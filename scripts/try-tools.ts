/**
 * Quick tool smoke-test for scenario 1 (shell layering).
 * Run: npm run try-tools
 */
import "dotenv/config";
import { getScriptDb } from "../lib/db";
import {
  getAccountHistory,
  getEntity,
  getOwnershipChain,
  getTransaction,
  recallSimilarCases,
  screenSanctions,
  searchAdverseMedia,
  traceFunds,
} from "../lib/agent/tools";

async function main() {
  const { db, client } = await getScriptDb();
  const txId = "tx_s1_layer_1";

  console.log("\n=== getTransaction ===");
  const tx = await getTransaction(db, txId);
  console.log(JSON.stringify(tx, null, 2).slice(0, 1500));

  console.log("\n=== getAccountHistory(acc_shell_1) ===");
  console.log(JSON.stringify(await getAccountHistory(db, "acc_shell_1", 365), null, 2).slice(0, 1200));

  console.log("\n=== getEntity(Pacific Nexus) ===");
  console.log(JSON.stringify(await getEntity(db, "Pacific Nexus Holdings"), null, 2).slice(0, 800));

  console.log("\n=== getOwnershipChain(ent_shell_2) ===");
  const own = await getOwnershipChain(db, "ent_shell_2", 3);
  console.log(
    JSON.stringify(
      {
        nodes: own.nodes.map((n) => n.name),
        edges: own.edges,
        ubos: own.ubos.map((u) => (u as { name: string }).name),
      },
      null,
      2
    )
  );

  console.log("\n=== traceFunds ===");
  console.log(JSON.stringify(await traceFunds(db, txId, 3, 72), null, 2).slice(0, 2000));

  console.log("\n=== screenSanctions(Viktor Petroff) ===");
  console.log(JSON.stringify(await screenSanctions(db, "Viktor Petroff", "1972-11-04", "RU"), null, 2).slice(0, 1500));

  console.log("\n=== searchAdverseMedia(Sofia Mendes) ===");
  console.log(JSON.stringify(await searchAdverseMedia(db, "Sofia Mendes"), null, 2).slice(0, 1000));

  console.log("\n=== recallSimilarCases ===");
  console.log(JSON.stringify(await recallSimilarCases(db, "layering shell OFAC"), null, 2).slice(0, 800));

  await client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
