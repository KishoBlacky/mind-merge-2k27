/* Seeds the events from the flyer and the first admin account. Safe to run repeatedly. */
const { env, assertEnv } = require('../config/env');
const { connectDB } = require('../config/db');
const S = require('../config/symposium');
const { Event, AdminUser } = require('../models');

(async () => {
  assertEnv();
  await connectDB();

  let created = 0;
  for (const [i, e] of S.events.entries()) {
    const slug = Event.slugify(e.name);
    // $setOnInsert: never overwrite rules/descriptions an admin has edited.
    const r = await Event.updateOne(
      { slug },
      {
        $setOnInsert: {
          slug,
          name: e.name,
          category: e.category,
          order: i + 1,
          isActive: true,
          description: e.description || '',
          rules: e.rules || [],
          coordinators: e.coordinators || [],
        },
      },
      { upsert: true }
    );
    if (r.upsertedCount) created++;
  }
  console.log(`Events: ${created} created, ${S.events.length - created} already present.`);

  const { email, password, name } = env.admin;
  if (env.isPlaceholder(email) || env.isPlaceholder(password)) {
    console.log('Admin: skipped (set ADMIN_EMAIL and ADMIN_PASSWORD in .env, then run "npm run seed" again).');
  } else if (password.length < 10) {
    console.log('Admin: skipped (ADMIN_PASSWORD must be at least 10 characters).');
  } else if (await AdminUser.findOne({ email: email.toLowerCase() })) {
    console.log(`Admin: ${email} already exists.`);
  } else {
    await AdminUser.create({ name, email, passwordHash: await AdminUser.hashPassword(password), role: 'superadmin' });
    console.log(`Admin: created superadmin ${email}`);
  }
  process.exit(0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
