const { Client } = require('pg');

const email = process.argv[2];
if (!email) {
  console.error('Usage: node make-admin.js <email>');
  process.exit(1);
}

const client = new Client({
  host: 'db.eiuhjnbqfwaaqeriqwmz.supabase.co',
  port: 6543,
  user: 'postgres',
  password: 'Taarunkarthik',
  database: 'postgres',
});

async function run() {
  try {
    await client.connect();
    console.log(`Connecting to database...`);
    
    // Call the postgres function set_user_role
    await client.query('SELECT public.set_user_role($1, $2)', [email, 'admin']);
    console.log(`Successfully promoted ${email} to admin!`);
    
    await client.end();
  } catch (err) {
    console.error('Failed to promote user:', err);
    process.exit(1);
  }
}

run();
