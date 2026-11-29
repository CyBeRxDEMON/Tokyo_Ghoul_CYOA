import assert from "node:assert/strict";
import test from "node:test";
import { buildContext, branchGate } from "./src/context.ts";
import { evaluateBuild } from "./src/data/evaluate-build.mjs";
import catalog from "./src/data/catalog.json" with { type: "json" };

const entry=(id,rank=1,target)=>({id,rank,target});
function resolve(selections=[],configurations={},kagune=""){
  const b={selections:selections.map(x=>typeof x==="string"?entry(x):x),configurations,kagune};
  const ctx=buildContext(b,catalog);
  const ledger=evaluateBuild(b,catalog,ctx);
  return {b,ctx,ledger,gate:id=>branchGate(catalog.choices[id],b,ledger.owned,ledger.facts)};
}
test("dated Insert candidates precede tier selection and carry no invented price or stat bundle",()=>{
  const era={"16.timeline-beginning-of-canon":"Beginning of Canon","01.rize-kamishiro":"Rize"};
  const opening=resolve(["01.character-insert","01.developed"],era);
  assert(opening.ctx.targetFacts["01.rize-kamishiro"].includes("eligible_in_selected_timeline"));
  assert(opening.ledger.facts.includes("selected-insert-tier"));
  assert(!opening.ledger.owned.includes("03.natural-ghoul"));
  const future=resolve(["01.character-insert","01.developed"],{"16.timeline-dragon":"Dragon","01.rize-kamishiro":"Rize"});
  assert(!future.ledger.facts.includes("eligible-insert-profile"));
  assert(!future.ledger.satisfies({fact:"eligible_in_selected_timeline"},"01.rize-kamishiro"));
});
test("selection and ownership control distinct source, biology and advancement branches",()=>{
  const empty=resolve();
  assert(empty.gate("07.ukaku"));
  assert(empty.gate("10.claws"));
  assert(empty.gate("01.ken-kaneki"));
  const first=resolve(["03.natural-ghoul","04.perfect-evolution"],{},"07.ukaku");
  assert.equal(first.gate("07.half-kakuja"),"");
  assert(first.gate("07.mastered-kakuja"));
  assert(first.ledger.facts.includes("flight-capable-morphology"));
  const mastery=resolve(["03.natural-ghoul","04.perfect-evolution",entry("07.rc-control",4),"07.mastered-kakuja",entry("07.rc-capacity",6),"07.dragon"]);
  assert(mastery.ledger.owned.includes("07.dragon"));
  assert.equal(mastery.gate("07.controlled-dragon"),"");
  const human=resolve(["03.ordinary-human","04.perfect-evolution","07.mastered-kakuja","07.dragon"]);
  assert(!human.ledger.owned.includes("07.dragon"));
  assert(!human.ledger.facts.includes("eligible-kakuja-evolution-route"));
});
test("an irrelevant OR branch stays hidden until any one constituent is present",()=>{
  assert(resolve().gate("11.bloodborne-kagune"));
  const s=resolve(["03.natural-ghoul"]);
  assert.equal(s.gate("11.bloodborne-kagune"),"");
  assert(!s.ledger.satisfies(catalog.choices["11.bloodborne-kagune"].requires));
});
test("factions, relationships and independent eye targets use eligible targets",()=>{
  const era={"16.timeline-beginning-of-canon":"Beginning of Canon"};
  const s=resolve([entry("14.faction-rank",1,"Anteiku"),entry("14.anteiku",1,"Anteiku"),entry("14.friend",1,"custom:Rei"),entry("14.friend",1,"Kuki Urie")],era);
  assert(s.ledger.owned.includes("14.anteiku"));
  assert(s.ledger.eligibleSelections.some(x=>x.target==="custom:Rei"));
  assert(s.ledger.eligibleSelections.some(x=>x.target==="Kuki Urie"));
  assert(!s.ledger.satisfies({fact:"eligible_in_selected_timeline"},"01.kuki-urie"));
  for (const id of ["14.clowns","14.sunlit-garden","14.v"]) {
    assert(resolve([entry("14.faction-rank",3,id),entry(id,1,id)],era).ledger.owned.includes(id));
    assert(!resolve([entry("14.faction-rank",3,"14.anteiku"),entry(id,1,"14.anteiku")],era).ledger.owned.includes(id));
  }
  const future={"16.timeline-six-years-future":"Six Years Future"};
  assert(!resolve([entry("14.friend",1,"01.kishou-arima")],future).ledger.owned.includes("14.friend"));
  assert(resolve([entry("14.friend",1,"01.kishou-arima")],{...future,"16.story-arima":"Survives"}).ledger.owned.includes("14.friend"));
  const eyes=resolve(["04.out-of-context-powers",entry("10.sharingan",5,"left"),entry("10.byakugan",1,"right"),"10.amaterasu"]);
  assert(eyes.ledger.owned.includes("10.amaterasu"));
  const invalid=resolve(["04.out-of-context-powers",entry("10.sharingan",5,"left"),entry("10.byakugan",1,"left"),"10.amaterasu"]);
  assert(!invalid.ledger.owned.includes("10.amaterasu"));
});
test("organization groups merge equivalent priced members across labels; native forms remain inherited",()=>{
  const row=(target,quantity)=>({...entry("14.member-groups",1,target),quantity,details:{species:"human",quality:1}});
  const groups=resolve([row("A",2),row("B",2),"14.custom-organization"]);
  assert(groups.ledger.owned.includes("14.custom-organization"));
  assert.equal(groups.ledger.spending.RP,Math.ceil(4**.75*2));
  const werewolf=resolve(["04.supernatural-species","03.werewolf",entry("04.weakness-removal",1,"silver")]);
  assert(werewolf.ledger.owned.includes("09.war-form"));
  assert(werewolf.ledger.owned.includes("04.weakness-removal"));
  assert(werewolf.gate("09.blood-development"));
  assert.equal(werewolf.gate("09.wolf-form"),"");
});
test("Ajin includes Undying once and resets physical conditioning, while skills survive both amnesias",()=>{
  const grants=resolve(["04.out-of-context-powers","10.ajin"]);
  assert(grants.ledger.owned.includes("04.undying"));
  assert(!grants.ledger.owned.includes("04.soul-protection"));
  assert.equal(grants.ledger.prices.find(p=>p.id==="10.ajin").amount,26);
  assert(!grants.ledger.prices.some(p=>p.id==="04.undying" && p.amount));
  assert(!resolve(["04.out-of-context-powers","10.ajin","04.eternal-youth"]).ledger.owned.includes("04.eternal-youth"));
  const memories=resolve(["01.reincarnation","06.amnesia","06.incarnation-amnesia",entry("12.cooking",2)]);
  assert.equal(memories.ledger.rewards.CP.raw,10);
  assert(memories.ledger.satisfies({effect:"12.cooking",rank:2}));
  assert(!resolve(["01.drop-in","06.incarnation-amnesia"]).ledger.owned.includes("06.incarnation-amnesia"));
  const study=resolve(["05.fast-learner"]);
  assert.equal(study.ledger.spending.CP,2);
  assert(!study.ledger.owned.includes("05.scientific"));
});
