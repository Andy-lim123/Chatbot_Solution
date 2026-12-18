import { createWriteStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { finished } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { loadCatalogue, type Catalogue } from "../src/catalogue/load.js";

const defaultOutputDirectory = fileURLToPath(new URL("./output/", import.meta.url));

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function knowledgeHtml(catalogue: Catalogue): string {
  const e = escapeHtml;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Kalsada — Player Knowledge</title>
  <meta name="description" content="Canonical Kalsada game guide, gangs, hideout tiers, currencies and FAQ. Game in development.">
</head>
<body>
<main>
  <header>
    <h1>${e(catalogue.game.websiteName)} Player Knowledge</h1>
    <p>${e(catalogue.game.tagline)} Status: <strong>in development</strong>.</p>
    <p>Former name: ${e(catalogue.game.formerName)}. Planned mechanics are labeled; no unconfirmed costs, drop odds, release dates, balances or prices are stated here.</p>
  </header>
  <section id="guide">
    <h2>Game guide</h2>
    <p>${e(catalogue.game.starterGang)}</p>
    <ol>${catalogue.game.guideSteps.map((step) => `<li>${e(step)}</li>`).join("")}</ol>
    <p>${e(catalogue.game.rosterConcept)}</p>
  </section>
  <section id="hideout-tiers">
    <h2>Hideout progression (planned mechanics)</h2>
    <ul>${catalogue.hideoutTiers.map((tier) => `<li><h3>${e(tier.name)}</h3><p>Active NPC capacity: ${tier.activeNpcCapacity}. The vice leader counts toward the shared cap.</p></li>`).join("")}</ul>
  </section>
  <section id="currencies">
    <h2>Currencies</h2>
    ${catalogue.game.currencies.map((currency) => `<article><h3>${e(currency.name)}</h3><p>${e(currency.note)}</p></article>`).join("")}
  </section>
  <section id="gangs">
    <h2>Gangs</h2>
    <p>${catalogue.gangs.length} gangs and ${catalogue.gangs.reduce((sum, gang) => sum + gang.wardrobe.length, 0)} wardrobe designs.</p>
    ${catalogue.gangs.map((gang) => `<article id="gang-${e(gang.id)}">
      <h3>${e(gang.name)}</h3>
      <p>Rarity: ${e(gang.rarity)}</p>
      <p>Vice leader: ${e(gang.viceLeader)}</p>
      <p>Signature hideout: ${e(gang.hideout)}</p>
      <p>Wardrobe looks: ${gang.wardrobe.map(e).join("; ")}</p>
    </article>`).join("\n")}
  </section>
  <section id="faq">
    <h2>Frequently asked questions</h2>
    ${catalogue.faq.map((faq) => `<article><h3>${e(faq.q)}</h3><p>${e(faq.a)}</p></article>`).join("\n")}
  </section>
</main>
</body>
</html>
`;
}

async function writeHandbookPdf(catalogue: Catalogue, outputPath: string): Promise<void> {
  const document = new PDFDocument({
    autoFirstPage: false,
    info: {
      Title: "Kalsada Player Handbook",
      Author: "Kalsada",
      Subject: "Game guide generated from the shared catalogue; game in development",
    },
    margin: 56,
  });
  const output = createWriteStream(outputPath);
  document.pipe(output);

  document.addPage();
  document.font("Helvetica-Bold").fontSize(34).text("KALSADA", { align: "center" });
  document.moveDown(0.5);
  document.fontSize(22).text("Player Handbook", { align: "center" });
  document.moveDown(2);
  document.font("Helvetica").fontSize(14).text(catalogue.game.tagline, { align: "center" });
  document.moveDown(2);
  document.font("Helvetica-Bold").fontSize(16).text("In development");
  document.font("Helvetica").fontSize(11).text(
    "This handbook is generated from the shared Kalsada catalogue. Mechanics described as planned are not final. No unconfirmed ticket costs, drop odds, release date, player balances or final prices are included.",
    { lineGap: 5 },
  );

  document.addPage();
  document.font("Helvetica-Bold").fontSize(24).text("Game Guide");
  document.moveDown();
  document.font("Helvetica").fontSize(11).text(catalogue.game.starterGang, { lineGap: 4 });
  document.moveDown();
  catalogue.game.guideSteps.forEach((step, index) => {
    document.text(`${index + 1}. ${step}`, { indent: 12, lineGap: 5 });
  });
  document.moveDown();
  document.text(catalogue.game.rosterConcept, { lineGap: 4 });

  document.addPage();
  document.font("Helvetica-Bold").fontSize(24).text("Hideouts and Currencies");
  document.moveDown();
  document.fontSize(11).text("Hideout progression is a planned mechanic. Active NPC capacity is shared and the vice leader counts toward it.");
  catalogue.hideoutTiers.forEach((tier) => {
    document.moveDown(0.5);
    document.font("Helvetica-Bold").text(`${tier.name}: ${tier.activeNpcCapacity} active NPCs`);
  });
  document.moveDown();
  document.font("Helvetica-Bold").fontSize(18).text("Distinct currencies");
  catalogue.game.currencies.forEach((currency) => {
    document.moveDown(0.4);
    document.font("Helvetica-Bold").fontSize(11).text(currency.name);
    document.font("Helvetica").text(currency.note, { lineGap: 3 });
  });

  catalogue.gangs.forEach((gang) => {
    document.addPage();
    document.font("Helvetica-Bold").fontSize(24).text(gang.name);
    document.font("Helvetica").fontSize(12).text(`Rarity: ${gang.rarity}`);
    document.moveDown();
    document.font("Helvetica-Bold").text("Vice leader");
    document.font("Helvetica").text(gang.viceLeader);
    document.moveDown();
    document.font("Helvetica-Bold").text("Signature hideout");
    document.font("Helvetica").text(gang.hideout);
    document.moveDown();
    document.font("Helvetica-Bold").text("Wardrobe looks");
    gang.wardrobe.forEach((look) => document.font("Helvetica").text(`• ${look}`, { indent: 12 }));
  });

  document.addPage();
  document.font("Helvetica-Bold").fontSize(24).text("Frequently Asked Questions");
  catalogue.faq.forEach((faq) => {
    document.moveDown();
    document.font("Helvetica-Bold").fontSize(12).text(faq.q, { lineGap: 3 });
    document.font("Helvetica").fontSize(10).text(faq.a, { lineGap: 4 });
  });

  document.end();
  await finished(output);
}

export async function buildHandbook(
  catalogue: Catalogue,
  outputDirectory = defaultOutputDirectory,
): Promise<{ pdfPath: string; htmlPath: string }> {
  await mkdir(outputDirectory, { recursive: true });
  const pdfPath = join(outputDirectory, "kalsada-handbook.pdf");
  const htmlPath = join(outputDirectory, "knowledge.html");
  await writeHandbookPdf(catalogue, pdfPath);
  await writeFile(htmlPath, knowledgeHtml(catalogue), "utf8");
  return { pdfPath, htmlPath };
}

if (process.argv[1]?.endsWith("build-handbook.ts")) {
  const result = await buildHandbook(await loadCatalogue());
  console.log(JSON.stringify(result));
}
