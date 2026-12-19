'use strict'

// TopDoom – "Notify me when the printed deck can be ordered" with double opt-in.
//
// Flow:
//   1. subscribe   (POST {email, consent, hp})  -> stores a PENDING entry, mails a confirmation link
//   2. confirm     (POST {token})               -> marks the entry CONFIRMED
//   3. unsubscribe (POST {token})               -> deletes the entry
//
// The links in the emails point to topdoom.com (?confirm=… / ?unsubscribe=…). The page then
// POSTs the token here. That way link scanners in mail programs (which only GET) cannot
// confirm an address on their own.
//
// Stored per address: email, status, random token, consent text + timestamps.
// No IP address, no user agent. Unconfirmed entries are removed by a Firestore TTL policy
// on `expireAt` (see firestore.indexes.json).

const crypto = require('node:crypto')
const { onRequest } = require('firebase-functions/https')
const { setGlobalOptions } = require('firebase-functions/options')
const { defineSecret, defineString, defineInt } = require('firebase-functions/params')
const logger = require('firebase-functions/logger')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore')
const nodemailer = require('nodemailer')

initializeApp()
const db = getFirestore()

setGlobalOptions({ region: 'europe-west3', maxInstances: 3, memory: '256MiB' })

const SMTP_HOST = defineString('SMTP_HOST')
const SMTP_PORT = defineInt('SMTP_PORT', { default: 587 })
const MAIL_FROM = defineString('MAIL_FROM') // e.g. "TopDoom <hello@topdoom.com>"
const SITE_URL = defineString('SITE_URL', { default: 'https://topdoom.com' })
const SMTP_USER = defineSecret('SMTP_USER')
const SMTP_PASS = defineSecret('SMTP_PASS')

// Must match the text next to the checkbox on the website.
const CONSENT_TEXT =
  'Yes, email me once when the printed TopDoom deck can be ordered. ' +
  'I can unsubscribe at any time. See the privacy policy for details.'

const PENDING_DAYS = 7 // unconfirmed entries are deleted after this
const RESEND_AFTER_MS = 10 * 60 * 1000 // no second confirmation mail within 10 minutes

const CORS = [/^https:\/\/(www\.)?topdoom\.com$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/]
const BASE = { cors: CORS, invoker: 'public' }

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const TOKEN_RE = /^[a-f0-9]{64}$/

const col = () => db.collection('subscribers')
const idFor = (email) => crypto.createHash('sha256').update(email).digest('hex')

function body(req) {
  if (req.body && typeof req.body === 'object') return req.body
  try { return JSON.parse(req.body || '{}') } catch (e) { return {} }
}

function onlyPost(req, res) {
  if (req.method === 'POST') return true
  res.status(405).json({ ok: false, error: 'method' })
  return false
}

function transport() {
  const port = SMTP_PORT.value()
  return nodemailer.createTransport({
    host: SMTP_HOST.value(),
    port,
    secure: port === 465,
    auth: { user: SMTP_USER.value(), pass: SMTP_PASS.value() },
  })
}

function confirmMail(email, token) {
  const site = SITE_URL.value().replace(/\/$/, '')
  const confirmUrl = `${site}/?confirm=${token}`
  const unsubUrl = `${site}/?unsubscribe=${token}`
  const text = [
    'Hi,',
    '',
    'someone (hopefully you) asked to be told when the printed TopDoom deck can be ordered.',
    'Please confirm your email address with this link:',
    '',
    confirmUrl,
    '',
    `If it was not you, ignore this email. Without confirmation your address is deleted within ${PENDING_DAYS} days.`,
    '',
    'After confirming you get exactly one more email: when the printed deck is available.',
    `Unsubscribe at any time: ${unsubUrl}`,
    '',
    '– TopDoom',
    `${site}  ·  Imprint: ${site}/impressum.html  ·  Privacy: ${site}/datenschutz.html`,
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#F6EFE2;font-family:Arial,Helvetica,sans-serif;color:#0F2B22">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px">
<p style="margin:0 0 14px;font-size:16px">Hi,</p>
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">someone (hopefully you) asked to be told when the printed <b>TopDoom</b> deck can be ordered. Please confirm your email address:</p>
<p style="margin:22px 0"><a href="${confirmUrl}" style="display:inline-block;background:#0F2B22;color:#F6EFE2;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px">Confirm my email</a></p>
<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#3E5A4F">If it was not you, ignore this email. Without confirmation your address is deleted within ${PENDING_DAYS} days.</p>
<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#3E5A4F">After confirming you get exactly one more email: when the printed deck is available. <a href="${unsubUrl}" style="color:#1E5A47">Unsubscribe</a> at any time.</p>
<p style="margin:22px 0 0;font-size:12px;color:#6B7F77">TopDoom · <a href="${site}" style="color:#6B7F77">${site.replace(/^https?:\/\//, '')}</a> · <a href="${site}/impressum.html" style="color:#6B7F77">Imprint</a> · <a href="${site}/datenschutz.html" style="color:#6B7F77">Privacy</a></p>
</div></body></html>`
  return {
    from: MAIL_FROM.value(),
    to: email,
    subject: 'Please confirm: TopDoom printed deck notification',
    text,
    html,
  }
}

exports.subscribe = onRequest({ ...BASE, secrets: [SMTP_USER, SMTP_PASS] }, async (req, res) => {
  if (!onlyPost(req, res)) return
  const b = body(req)

  // Honeypot: bots fill every field. Pretend success.
  if (b.hp) return res.json({ ok: true })

  const email = String(b.email || '').trim().toLowerCase()
  if (email.length > 254 || !EMAIL_RE.test(email)) return res.status(400).json({ ok: false, error: 'email' })
  if (b.consent !== true) return res.status(400).json({ ok: false, error: 'consent' })

  const ref = col().doc(idFor(email))
  const now = Date.now()
  let token = null

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const d = snap.exists ? snap.data() : null
    if (d && d.status === 'confirmed') return // already in, same answer as for new addresses
    if (d && d.status === 'pending' && d.lastMailAt && now - d.lastMailAt.toMillis() < RESEND_AFTER_MS) return
    token = crypto.randomBytes(32).toString('hex')
    tx.set(ref, {
      email,
      status: 'pending',
      token,
      consentText: CONSENT_TEXT,
      source: 'printed-deck',
      createdAt: d && d.createdAt ? d.createdAt : FieldValue.serverTimestamp(),
      lastMailAt: Timestamp.fromMillis(now),
      expireAt: Timestamp.fromMillis(now + PENDING_DAYS * 24 * 3600 * 1000),
    })
  })

  if (token) {
    try {
      await transport().sendMail(confirmMail(email, token))
    } catch (err) {
      logger.error('confirmation mail failed', { code: err.code, response: err.response })
      await ref.update({ lastMailAt: FieldValue.delete() }).catch(() => {})
      return res.status(502).json({ ok: false, error: 'mail' })
    }
  }
  // Same response in every case, so nobody can find out whether an address is registered.
  res.json({ ok: true })
})

async function byToken(token) {
  if (!TOKEN_RE.test(token)) return null
  const q = await col().where('token', '==', token).limit(1).get()
  return q.empty ? null : q.docs[0]
}

exports.confirm = onRequest(BASE, async (req, res) => {
  if (!onlyPost(req, res)) return
  const doc = await byToken(String(body(req).token || ''))
  if (!doc) return res.status(404).json({ ok: false, error: 'token' })
  if (doc.get('status') !== 'confirmed') {
    await doc.ref.update({
      status: 'confirmed',
      confirmedAt: FieldValue.serverTimestamp(),
      expireAt: FieldValue.delete(),
      lastMailAt: FieldValue.delete(),
    })
  }
  res.json({ ok: true })
})

exports.unsubscribe = onRequest(BASE, async (req, res) => {
  if (!onlyPost(req, res)) return
  const doc = await byToken(String(body(req).token || ''))
  if (doc) await doc.ref.delete()
  res.json({ ok: true }) // also ok if already gone
})
