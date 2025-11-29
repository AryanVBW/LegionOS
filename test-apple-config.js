require('dotenv').config({ path: 'electron-builder.env' });

console.log('🍎 Apple Configuration Check:');
console.log('APPLE_ID:', process.env.APPLE_ID);
console.log('APPLE_ID_PASSWORD:', process.env.APPLE_ID_PASSWORD ? '✅ Set (hidden)' : '❌ Missing');
console.log('APPLE_TEAM_ID:', process.env.APPLE_TEAM_ID);

// Validate Team ID format
const teamId = process.env.APPLE_TEAM_ID;
if (teamId && teamId.length === 10 && /^[A-Z0-9]+$/.test(teamId)) {
  console.log('✅ Team ID format looks correct!');
} else {
  console.log('❌ Team ID needs to be updated (should be 10 characters, letters and numbers)');
}