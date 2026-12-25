/**
 * Adds the festival list (src/data/festivalList.js) to the greeting-bar festivals in the site settings.
 * Festivals already there (same name and start date) are skipped, so it is safe to run again.
 *
 *   node src/scripts/seedFestivals.js            -> shows what would be added, changes nothing
 *   node src/scripts/seedFestivals.js --save     -> adds them
 *   node src/scripts/seedFestivals.js --save --backup=<file.json>   -> also saves the current list to a file first
 */
import dotenv from "dotenv";
import { writeFileSync } from "node:fs";
import mongoose from "mongoose";
import SiteConfig from "../models/SiteConfig.js";
import { FESTIVAL_LIST } from "../data/festivalList.js";

dotenv.config({ quiet: true });

const save = process.argv.includes("--save");
const backup = process.argv.find((a) => a.startsWith("--backup="))?.slice("--backup=".length);
const MAX_EVENTS = 60; // the admin refuses to save more than this

await mongoose.connect(process.env.MONGO_URI);
try {
  const config = await SiteConfig.findOne({ key: "default" }).select("festive").lean();
  if (!config) throw new Error("No site settings found. Open the admin once so they are created, then run this again.");

  const current = config.festive?.events || [];
  if (backup) {
    writeFileSync(backup, JSON.stringify(config.festive || {}, null, 2));
    console.log(`Saved the current festival settings (${current.length} festivals) to ${backup}`);
  }

  const have = new Set(current.map((e) => `${e.name}|${e.startDate}`));
  const fresh = FESTIVAL_LIST.filter((e) => !have.has(`${e.name}|${e.startDate}`));

  console.log(`Already saved: ${current.length}. In the list: ${FESTIVAL_LIST.length}. New: ${fresh.length}.`);
  fresh.forEach((e) => console.log(`  + ${e.startDate} → ${e.endDate}  ${e.name}`));

  if (current.length + fresh.length > MAX_EVENTS) {
    throw new Error(`That would make ${current.length + fresh.length} festivals; the admin allows ${MAX_EVENTS}. Delete ended ones first.`);
  }

  if (!save) {
    console.log("\nNothing changed. Run again with --save to add them.");
  } else if (fresh.length) {
    await SiteConfig.updateOne({ key: "default" }, { $push: { "festive.events": { $each: fresh } } }, { runValidators: true });
    const after = await SiteConfig.findOne({ key: "default" }).select("festive").lean();
    console.log(`\nDone. The site now has ${after.festive.events.length} festivals (greeting bar ${after.festive.enabled === false ? "OFF" : "on"}).`);
  } else {
    console.log("\nEverything in the list is already saved.");
  }
} catch (err) {
  console.error("Stopped:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
