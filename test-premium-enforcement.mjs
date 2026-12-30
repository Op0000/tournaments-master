#!/usr/bin/env node
/**
 * Premium Enforcement Integration Test
 * Validates that all enforcement layers are operational
 */

import { checkFeatureAccess, validateTournamentData, validateCustomizationData, getFeatureAvailability } from './src/dashboard/premiumEnforcement.js';
import { PLANS } from './src/premium/plans.js';

console.log('🧪 Premium Enforcement Integration Test\n');

// Test data
const testGuildIds = {
  free: 'test_free_guild',
  starter: 'test_starter_guild',
  pro: 'test_pro_guild',
  elite: 'test_elite_guild'
};

// Setup test guilds with different plans
async function setupTestGuilds() {
  const { loadGuild, saveGuild } = await import('./src/storage/guildStore.js');
  
  for (const [plan, guildId] of Object.entries(testGuildIds)) {
    const guild = loadGuild(guildId);
    guild.premium = {
      plan: plan,
      since: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
      billingCycle: 'monthly',
      autoRenew: true
    };
    saveGuild(guildId, guild);
  }
  
  console.log('✅ Test guilds setup complete\n');
}

// Test feature access
function testFeatureAccess() {
  console.log('📋 Testing Feature Access...\n');
  
  const features = [
    { name: 'csvExport', requiredPlans: [PLANS.PRO, PLANS.ELITE] },
    { name: 'jsonExport', requiredPlans: [PLANS.ELITE] },
    { name: 'publicListings', requiredPlans: [PLANS.PRO, PLANS.ELITE] },
    { name: 'activityLog', requiredPlans: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE] },
    { name: 'customBranding', requiredPlans: [PLANS.PRO, PLANS.ELITE] },
    { name: 'autoStartTournaments', requiredPlans: [PLANS.PRO, PLANS.ELITE] },
    { name: 'basicAnalytics', requiredPlans: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE] },
    { name: 'webhookIntegrations', requiredPlans: [PLANS.PRO, PLANS.ELITE] }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const feature of features) {
    for (const [plan, guildId] of Object.entries(testGuildIds)) {
      const access = checkFeatureAccess(guildId, feature.name);
      const shouldHaveAccess = feature.requiredPlans.includes(plan);
      
      if (access.allowed === shouldHaveAccess) {
        passed++;
        console.log(`  ✅ ${plan.padEnd(7)} ${feature.name.padEnd(25)} ${access.allowed ? 'GRANTED' : 'DENIED'} ✓`);
      } else {
        failed++;
        console.log(`  ❌ ${plan.padEnd(7)} ${feature.name.padEnd(25)} ${access.allowed ? 'GRANTED' : 'DENIED'} ✗ (expected ${shouldHaveAccess ? 'GRANTED' : 'DENIED'})`);
      }
    }
  }
  
  console.log(`\n  Tests: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

// Test data validation
function testDataValidation() {
  console.log('🛡️ Testing Data Validation...\n');
  
  let passed = 0;
  let failed = 0;
  
  // Test tournament data validation
  const tournamentData = {
    name: 'Test Tournament',
    publicListing: true,
    bannerUrl: 'https://example.com/banner.png',
    automation: {
      enabled: true,
      startAt: new Date().toISOString(),
      startWhenFull: true
    }
  };
  
  // Free plan should have all premium fields removed
  const freeValidation = validateTournamentData(testGuildIds.free, tournamentData);
  if (freeValidation.sanitizedData.publicListing === false && 
      !freeValidation.sanitizedData.bannerUrl &&
      freeValidation.sanitizedData.automation.enabled === false) {
    console.log('  ✅ Free plan: Premium fields correctly removed');
    passed++;
  } else {
    console.log('  ❌ Free plan: Premium fields not properly sanitized');
    failed++;
  }
  
  // Pro plan should allow most features
  const proValidation = validateTournamentData(testGuildIds.pro, tournamentData);
  if (proValidation.sanitizedData.publicListing === true && 
      proValidation.sanitizedData.bannerUrl &&
      proValidation.sanitizedData.automation.enabled === true) {
    console.log('  ✅ Pro plan: Premium fields correctly preserved');
    passed++;
  } else {
    console.log('  ❌ Pro plan: Premium fields incorrectly removed');
    failed++;
  }
  
  // Test customization data validation
  const customizationData = {
    embedColor: '#ff0000',
    footerText: 'Custom Footer',
    customEmoji: { trophy: 'emoji_id' }
  };
  
  // Free plan should only be blocked
  const freeCustomValidation = validateCustomizationData(testGuildIds.free, customizationData);
  if (!freeCustomValidation.sanitizedData.embedColor) {
    console.log('  ✅ Free plan: Customization correctly blocked');
    passed++;
  } else {
    console.log('  ❌ Free plan: Customization not properly blocked');
    failed++;
  }
  
  // Elite plan should allow everything
  const eliteCustomValidation = validateCustomizationData(testGuildIds.elite, customizationData);
  if (eliteCustomValidation.sanitizedData.embedColor &&
      eliteCustomValidation.sanitizedData.footerText &&
      eliteCustomValidation.sanitizedData.customEmoji) {
    console.log('  ✅ Elite plan: All customization features available');
    passed++;
  } else {
    console.log('  ❌ Elite plan: Customization features blocked incorrectly');
    failed++;
  }
  
  console.log(`\n  Tests: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

// Test feature availability API response
function testFeatureAvailability() {
  console.log('🔍 Testing Feature Availability API...\n');
  
  let passed = 0;
  let failed = 0;
  
  for (const [plan, guildId] of Object.entries(testGuildIds)) {
    const availability = getFeatureAvailability(guildId);
    
    if (availability._planInfo && availability._planInfo.plan === plan) {
      console.log(`  ✅ ${plan.padEnd(7)} plan info correct`);
      passed++;
    } else {
      console.log(`  ❌ ${plan.padEnd(7)} plan info incorrect`);
      failed++;
    }
    
    // Check a few key features
    if (plan === PLANS.FREE) {
      if (!availability.csvExport.available && !availability.publicListings.available) {
        console.log(`  ✅ ${plan.padEnd(7)} premium features correctly unavailable`);
        passed++;
      } else {
        console.log(`  ❌ ${plan.padEnd(7)} premium features incorrectly available`);
        failed++;
      }
    }
    
    if (plan === PLANS.ELITE) {
      if (availability.csvExport.available && availability.jsonExport.available) {
        console.log(`  ✅ ${plan.padEnd(7)} all export features available`);
        passed++;
      } else {
        console.log(`  ❌ ${plan.padEnd(7)} export features not available`);
        failed++;
      }
    }
  }
  
  console.log(`\n  Tests: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

// Run all tests
async function runTests() {
  try {
    await setupTestGuilds();
    
    const featureAccessPassed = testFeatureAccess();
    const dataValidationPassed = testDataValidation();
    const availabilityPassed = testFeatureAvailability();
    
    console.log('═══════════════════════════════════════\n');
    
    if (featureAccessPassed && dataValidationPassed && availabilityPassed) {
      console.log('✅ ALL TESTS PASSED - Premium enforcement is operational!\n');
      process.exit(0);
    } else {
      console.log('❌ SOME TESTS FAILED - Review enforcement implementation\n');
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Test execution failed:', err);
    process.exit(1);
  }
}

// Run tests
runTests();
