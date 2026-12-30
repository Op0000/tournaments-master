import fs from "fs";
import path from "path";

const FLAG_FILE = path.resolve("src/utils/.restart");

export function markRestart() {
  fs.writeFileSync(FLAG_FILE, "1");
}

export function consumeRestartFlag() {
  if (!fs.existsSync(FLAG_FILE)) return false;
  fs.unlinkSync(FLAG_FILE);
  return true;
}