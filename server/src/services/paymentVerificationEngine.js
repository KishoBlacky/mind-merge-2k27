const { env } = require('../config/env');

/**
 * Evaluates a student's payment submission against an authoritative payment/UPI verification API
 * when configured. Never fabricates or simulates a successful verification: if no verification
 * service is configured or the service is unavailable/inconclusive, safely routes to MANUAL REVIEW.
 */
async function verifyPaymentSubmission({ transactionId, expectedAmount, category, studentEmail, screenshot }) {
  const apiUrl = process.env.PAYMENT_VERIFICATION_API_URL || env.payment.verificationApiUrl;
  const apiKey = process.env.PAYMENT_VERIFICATION_API_KEY || env.payment.verificationApiKey;
  const timeoutMs = Number(process.env.PAYMENT_VERIFICATION_TIMEOUT_MS) || env.payment.verificationTimeoutMs || 8000;
  const now = new Date();

  if (!apiUrl) {
    return {
      decision: 'MANUAL REVIEW',
      transactionStatus: 'UNVERIFIED',
      verificationSource: 'MANUAL_REVIEW_REQUIRED',
      verifiedTransactionId: undefined,
      verifiedTransactionAmount: undefined,
      verificationTimestamp: now,
      reason: 'Direct UPI QR payment requires administrator review (no authoritative verification API configured).',
      ocrDetails: undefined,
    };
  }

  let res;
  let data;
  try {
    res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}`, 'X-API-Key': apiKey } : {}),
      },
      body: JSON.stringify({
        transactionId,
        expectedAmount,
        category,
        email: studentEmail,
        screenshot: screenshot
          ? { filename: screenshot.filename, mimeType: screenshot.mimeType, size: screenshot.size }
          : null,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return {
        decision: 'MANUAL REVIEW',
        transactionStatus: 'UNVERIFIED',
        verificationSource: 'VERIFICATION_API_UNAVAILABLE',
        verifiedTransactionId: undefined,
        verifiedTransactionAmount: undefined,
        verificationTimestamp: now,
        reason: `Payment verification service returned HTTP ${res.status}. Routed for manual review.`,
        ocrDetails: undefined,
      };
    }

    data = await res.json();
  } catch (err) {
    return {
      decision: 'MANUAL REVIEW',
      transactionStatus: 'UNVERIFIED',
      verificationSource: 'VERIFICATION_API_UNAVAILABLE',
      verifiedTransactionId: undefined,
      verifiedTransactionAmount: undefined,
      verificationTimestamp: now,
      reason: `Payment verification service unreachable (${err.message}). Routed for manual review.`,
      ocrDetails: undefined,
    };
  }

  const normalizedStatus = String(data?.status || '').toUpperCase();
  const verifiedTxId = data?.transactionId ? String(data.transactionId).trim().toUpperCase() : transactionId;
  const verifiedAmount = data?.amount !== undefined && data?.amount !== null ? Number(data.amount) : undefined;
  const ocrDetails = data?.ocrDetails
    ? {
        extractedUtr: data.ocrDetails.extractedUtr ? String(data.ocrDetails.extractedUtr).trim().toUpperCase() : undefined,
        extractedAmount:
          data.ocrDetails.extractedAmount !== undefined && data.ocrDetails.extractedAmount !== null
            ? Number(data.ocrDetails.extractedAmount)
            : undefined,
        matchStatus: data.ocrDetails.matchStatus ? String(data.ocrDetails.matchStatus).slice(0, 60) : undefined,
        rawSummary: data.ocrDetails.rawSummary ? String(data.ocrDetails.rawSummary).slice(0, 500) : undefined,
      }
    : undefined;

  if (data?.exists === false || normalizedStatus === 'INVALID' || normalizedStatus === 'NOT_FOUND') {
    return {
      decision: 'REJECTED',
      transactionStatus: 'INVALID',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: undefined,
      verifiedTransactionAmount: undefined,
      verificationTimestamp: now,
      reason: data?.reason || 'The submitted UTR / Transaction ID could not be verified as a valid transaction.',
      ocrDetails,
    };
  }

  if (normalizedStatus === 'FAILED' || normalizedStatus === 'FAILURE' || normalizedStatus === 'REVERSED') {
    return {
      decision: 'REJECTED',
      transactionStatus: 'FAILED',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: verifiedTxId,
      verifiedTransactionAmount: Number.isFinite(verifiedAmount) ? verifiedAmount : undefined,
      verificationTimestamp: now,
      reason: data?.reason || 'The UPI payment transaction failed and was not received.',
      ocrDetails,
    };
  }

  if (normalizedStatus !== 'SUCCESS') {
    return {
      decision: 'MANUAL REVIEW',
      transactionStatus: 'UNVERIFIED',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: verifiedTxId,
      verifiedTransactionAmount: Number.isFinite(verifiedAmount) ? verifiedAmount : undefined,
      verificationTimestamp: now,
      reason: data?.reason || 'Transaction status is inconclusive and requires administrator review.',
      ocrDetails,
    };
  }

  if (!Number.isFinite(verifiedAmount)) {
    return {
      decision: 'MANUAL REVIEW',
      transactionStatus: 'UNVERIFIED',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: verifiedTxId,
      verifiedTransactionAmount: undefined,
      verificationTimestamp: now,
      reason: 'Verified transaction amount missing from provider response. Routed for manual review.',
      ocrDetails,
    };
  }

  if (verifiedAmount !== Number(expectedAmount)) {
    return {
      decision: 'REJECTED',
      transactionStatus: 'AMOUNT_MISMATCH',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: verifiedTxId,
      verifiedTransactionAmount: verifiedAmount,
      verificationTimestamp: now,
      reason: `Incorrect payment amount. Expected ₹${expectedAmount} for ${category}, but verified transaction amount was ₹${verifiedAmount}.`,
      ocrDetails,
    };
  }

  if (
    data?.screenshotConflict === true ||
    (ocrDetails?.extractedUtr && ocrDetails.extractedUtr !== String(transactionId).toUpperCase()) ||
    (Number.isFinite(ocrDetails?.extractedAmount) && ocrDetails.extractedAmount !== verifiedAmount)
  ) {
    return {
      decision: 'MANUAL REVIEW',
      transactionStatus: 'UNVERIFIED',
      verificationSource: data?.source || 'VERIFICATION_API',
      verifiedTransactionId: verifiedTxId,
      verifiedTransactionAmount: verifiedAmount,
      verificationTimestamp: now,
      reason: 'Uploaded screenshot details conflict with submitted UTR or verified transaction. Requires manual review.',
      ocrDetails,
    };
  }

  return {
    decision: 'APPROVED',
    transactionStatus: 'SUCCESS',
    verificationSource: data?.source || 'VERIFICATION_API',
    verifiedTransactionId: verifiedTxId,
    verifiedTransactionAmount: verifiedAmount,
    verificationTimestamp: now,
    reason: 'Payment independently verified as SUCCESS with matching category amount.',
    ocrDetails,
  };
}

module.exports = { verifyPaymentSubmission };
