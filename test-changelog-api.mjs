import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

async function testChangelogAPI() {
  try {
    const GITHUB_REPO = "vgteam416/tournaments-bot";
    const headers = { 'User-Agent': 'Tournaments-Master-Bot' };
    
    if (process.env.GITHUB_TOKEN) {
      headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
      console.log('✓ GitHub token found');
    } else {
      console.log('⚠ No GitHub token found');
    }

    console.log(`Fetching releases from: https://api.github.com/repos/${GITHUB_REPO}/releases`);
    
    const response = await axios.get(`https://api.github.com/repos/${GITHUB_REPO}/releases`, {
      headers
    });
    
    console.log(`✓ Response status: ${response.status}`);
    console.log(`✓ Number of releases: ${response.data.length}`);
    
    if (response.data.length > 0) {
      console.log('\nFirst release:');
      console.log(`  - Tag: ${response.data[0].tag_name}`);
      console.log(`  - Name: ${response.data[0].name}`);
      console.log(`  - Published: ${response.data[0].published_at}`);
    } else {
      console.log('\n⚠ No releases found in repository');
    }
    
  } catch (err) {
    console.error('✗ Error:', err.message);
    if (err.response) {
      console.error('  Status:', err.response.status);
      console.error('  Data:', JSON.stringify(err.response.data, null, 2));
    }
  }
}

testChangelogAPI();
