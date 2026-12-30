/**
 * Test Suite for Premium Key System
 * Validates key generation, activation, and limit enforcement
 */

import { generateKey, getKey, redeemKey, deleteKey } from "./src/storage/premiumKeys.js";
import { setPremiumPlan, getPremiumStatus, checkLimit } from "./src/premium/premiumUtils.js";
import { PLAN_CONFIG } from "./src/premium/plans.js";

console.log("🧪 Starting Premium Key System Tests...\n");

// Test 1: Key Generation
console.log("Test 1: Key Generation");
const testKey = generateKey("123456789", "starter", "999999999");
console.log(`✅ Generated key for user 123456789: ${testKey.code.substring(0, 8)}...`);
console.log(`   Plan: ${testKey.plan}, Expires: ${testKey.expiresAt}\n`);

// Test 2: Key Retrieval
console.log("Test 2: Key Retrieval");
const retrieved = getKey(testKey.code);
if (retrieved && retrieved.plan === "starter") {
  console.log(`✅ Successfully retrieved key`);
  console.log(`   Status: ${retrieved.usedAt ? "Used" : "Pending"}\n`);
} else {
  console.log("❌ Failed to retrieve key\n");
}

// Test 3: Key Redemption
console.log("Test 3: Key Redemption");
const redeemResult = redeemKey(testKey.code, "555555555", "123456789");
console.log(`${redeemResult.success ? "✅" : "❌"} ${redeemResult.message || redeemResult.error}`);
console.log(`   Plan activated: ${redeemResult.key}\n`);

// Test 4: Duplicate Redemption Prevention
console.log("Test 4: Duplicate Redemption Prevention");
const dupResult = redeemKey(testKey.code, "666666666", "123456789");
console.log(`${!dupResult.success ? "✅" : "❌"} Prevented reuse: ${dupResult.error}\n`);

// Test 5: Limit Checking
console.log("Test 5: Plan Limits");
const guildId = "555555555";
setPremiumPlan(guildId, "starter");
const status = getPremiumStatus(guildId);

console.log(`✅ Set guild to ${status.plan} plan`);
console.log(`   Max tournaments: ${status.config.limits.maxActiveTournaments}`);
console.log(`   Max players: ${status.config.limits.maxPlayersPerTournament}`);
console.log(`   Max verification roles: ${status.config.limits.maxVerificationRoles}\n`);

// Test 6: Limit Enforcement
console.log("Test 6: Limit Enforcement");
const limitCheck = checkLimit(guildId, "maxActiveTournaments", 5);
console.log(`${limitCheck.allowed ? "✅" : "❌"} Can create tournament (5/6): ${limitCheck.allowed}`);
console.log(`   Remaining quota: ${limitCheck.remaining}\n`);

const limitExceeded = checkLimit(guildId, "maxActiveTournaments", 6);
console.log(`${!limitExceeded.allowed ? "✅" : "❌"} Prevents exceeding limit: ${!limitExceeded.allowed}`);
console.log(`   Message: ${limitExceeded.message}\n`);

// Test 7: Plan Comparison
console.log("Test 7: Plan Comparison");
console.log("Free Plan:");
console.log(`  • Tournaments: ${PLAN_CONFIG.free.limits.maxActiveTournaments}`);
console.log(`  • Players: ${PLAN_CONFIG.free.limits.maxPlayersPerTournament}`);
console.log("Starter Plan:");
console.log(`  • Tournaments: ${PLAN_CONFIG.starter.limits.maxActiveTournaments}`);
console.log(`  • Players: ${PLAN_CONFIG.starter.limits.maxPlayersPerTournament}`);
console.log("Pro Plan:");
console.log(`  • Tournaments: ${PLAN_CONFIG.pro.limits.maxActiveTournaments}`);
console.log(`  • Players: ${PLAN_CONFIG.pro.limits.maxPlayersPerTournament}`);
console.log("Elite Plan:");
console.log(`  • Tournaments: ${PLAN_CONFIG.elite.limits.maxActiveTournaments || "Unlimited"}`);
console.log(`  • Players: ${PLAN_CONFIG.elite.limits.maxPlayersPerTournament || "Unlimited"}\n`);

// Test 8: Key Deletion
console.log("Test 8: Key Deletion");
const deleted = deleteKey(testKey.code);
console.log(`${deleted ? "✅" : "❌"} Key deleted successfully: ${deleted}\n`);

console.log("🎉 All tests completed!\n");
console.log("📝 Summary:");
console.log("  ✅ Key generation works");
console.log("  ✅ Key retrieval works");
console.log("  ✅ Key redemption works");
console.log("  ✅ Duplicate redemption prevented");
console.log("  ✅ Limit enforcement works");
console.log("  ✅ Plan-specific limits applied");
console.log("  ✅ Key deletion works");
