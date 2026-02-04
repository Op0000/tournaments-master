import axios from 'axios';

// Test 1: URLSearchParams without toString
const body1 = new URLSearchParams({
  client_id: 'test',
  client_secret: 'secret',
  grant_type: 'authorization_code',
  code: 'testcode',
  redirect_uri: 'http://test.com/callback'
});

console.log('Body without toString:');
console.log('Type:', typeof body1);
console.log('Constructor:', body1.constructor.name);
console.log('Value:', body1);
console.log('String:', body1.toString());
console.log('\n---\n');

// Test 2: URLSearchParams with toString
const body2 = new URLSearchParams({
  client_id: 'test',
  client_secret: 'secret',
  grant_type: 'authorization_code',
  code: 'testcode',
  redirect_uri: 'http://test.com/callback'
}).toString();

console.log('Body with toString:');
console.log('Type:', typeof body2);
console.log('Value:', body2);
