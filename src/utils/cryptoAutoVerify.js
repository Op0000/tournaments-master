const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const LTC_API_URL = "https://api.blockcypher.com/v1/ltc/main/txs";

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isAmountEnough(received, expected, tolerancePct = 2) {
  if (!Number.isFinite(expected) || expected <= 0) {
    return true;
  }

  const tolerance = Math.max(0, toNumber(tolerancePct, 2));
  const minAllowed = expected * (1 - tolerance / 100);
  return received >= minAllowed;
}

async function verifySolTransfer({ txHash, wallet, expectedCoinAmount, tolerancePct = 2, confirmationsRequired = 1 }) {
  const statusResponse = await fetch(SOLANA_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getSignatureStatuses",
      params: [[txHash], { searchTransactionHistory: true }]
    })
  });

  const statusData = await statusResponse.json();
  const signatureStatus = statusData?.result?.value?.[0] || null;
  if (!signatureStatus) {
    return { verified: false, status: "failed", reason: "Transaction not found on Solana." };
  }

  const confirmations = signatureStatus.confirmations == null ? 999 : toNumber(signatureStatus.confirmations, 0);
  const confirmationStatus = signatureStatus.confirmationStatus || "unknown";
  const isConfirmed = confirmationStatus === "confirmed" || confirmationStatus === "finalized";

  if (!isConfirmed || confirmations < confirmationsRequired) {
    return {
      verified: false,
      status: "failed",
      reason: `Transaction is not sufficiently confirmed. Required: ${confirmationsRequired}`,
      confirmations
    };
  }

  const txResponse = await fetch(SOLANA_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: [txHash, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]
    })
  });

  const txData = await txResponse.json();
  const tx = txData?.result;
  if (!tx || !tx.meta || !tx.transaction?.message) {
    return { verified: false, status: "failed", reason: "Unable to read transaction details from Solana." };
  }

  const accountKeys = tx.transaction.message.accountKeys || [];
  const walletIndex = accountKeys.findIndex((item) => {
    const key = typeof item === "string" ? item : item?.pubkey;
    return key === wallet;
  });

  if (walletIndex === -1) {
    return { verified: false, status: "failed", reason: "Destination wallet was not found in this transaction." };
  }

  const preBalance = toNumber(tx.meta.preBalances?.[walletIndex], 0);
  const postBalance = toNumber(tx.meta.postBalances?.[walletIndex], 0);
  const receivedSol = (postBalance - preBalance) / 1e9;

  if (receivedSol <= 0) {
    return { verified: false, status: "failed", reason: "No SOL received by destination wallet." };
  }

  if (!isAmountEnough(receivedSol, expectedCoinAmount, tolerancePct)) {
    return {
      verified: false,
      status: "failed",
      reason: `Underpaid for SOL. Received ${receivedSol.toFixed(8)} SOL.`,
      receivedAmount: receivedSol,
      expectedAmount: expectedCoinAmount
    };
  }

  return {
    verified: true,
    status: "paid",
    receivedAmount: receivedSol,
    confirmations
  };
}

async function verifyLtcTransfer({ txHash, wallet, expectedCoinAmount, tolerancePct = 2, confirmationsRequired = 2 }) {
  const response = await fetch(`${LTC_API_URL}/${encodeURIComponent(txHash)}`);
  const tx = await response.json();

  if (!tx || tx.error) {
    return { verified: false, status: "failed", reason: "Transaction not found on Litecoin." };
  }

  const confirmations = toNumber(tx.confirmations, 0);
  if (confirmations < confirmationsRequired) {
    return {
      verified: false,
      status: "failed",
      reason: `Transaction has insufficient confirmations. Required: ${confirmationsRequired}`,
      confirmations
    };
  }

  const outputs = Array.isArray(tx.outputs) ? tx.outputs : [];
  let receivedSatoshis = 0;

  for (const output of outputs) {
    const addresses = Array.isArray(output.addresses) ? output.addresses : [];
    if (addresses.includes(wallet)) {
      receivedSatoshis += toNumber(output.value, 0);
    }
  }

  const receivedLtc = receivedSatoshis / 1e8;
  if (receivedLtc <= 0) {
    return { verified: false, status: "failed", reason: "No LTC output found for destination wallet." };
  }

  if (!isAmountEnough(receivedLtc, expectedCoinAmount, tolerancePct)) {
    return {
      verified: false,
      status: "failed",
      reason: `Underpaid for LTC. Received ${receivedLtc.toFixed(8)} LTC.`,
      receivedAmount: receivedLtc,
      expectedAmount: expectedCoinAmount
    };
  }

  return {
    verified: true,
    status: "paid",
    receivedAmount: receivedLtc,
    confirmations
  };
}

export async function autoVerifyCryptoPayment({ mode, txHash, wallet, expectedCoinAmount, tolerancePct, confirmationsRequired }) {
  if (mode === "SOL") {
    return verifySolTransfer({ txHash, wallet, expectedCoinAmount, tolerancePct, confirmationsRequired });
  }

  if (mode === "LTC") {
    return verifyLtcTransfer({ txHash, wallet, expectedCoinAmount, tolerancePct, confirmationsRequired });
  }

  return {
    verified: false,
    status: "pending_review",
    reason: "Auto verification is only enabled for LTC and SOL currently."
  };
}
