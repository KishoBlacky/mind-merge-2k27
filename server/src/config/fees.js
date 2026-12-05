const S = require('./symposium');
const { env } = require('./env');

/** Returns effective online and on-spot fees, allowing env overrides without hardcoding in components. */
function getFees() {
  const ugOnline = Number.isFinite(env.payment.ugFeeOnline) && env.payment.ugFeeOnline >= 0 ? env.payment.ugFeeOnline : S.fees.online.UG;
  const pgOnline = Number.isFinite(env.payment.pgFeeOnline) && env.payment.pgFeeOnline >= 0 ? env.payment.pgFeeOnline : S.fees.online.PG;
  return {
    online: { UG: ugOnline, PG: pgOnline },
    onSpot: { ...S.fees.onSpot },
  };
}

module.exports = { getFees };
