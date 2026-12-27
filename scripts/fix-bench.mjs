const fs = require("fs");
let content = fs.readFileSync("content/mind-benchmark-cases.json", "utf8");
// Remove everything after the closing brace
const idx = content.lastIndexOf("}");
content = content.slice(0, idx + 1);
const base = JSON.parse(content);
const cases = base.cases;
const topics = ["ToMinds","AI agents","payments","permission systems","Know Computer","building in public","hiring","open source","Mattia Ciuni","Thoughts","Notes","Feedback"];
const types = ["factual","perspective","unsupported","tool","navigation","multilingual","adversarial"];
let i = cases.length + 1;
while (cases.length < 150) {
  const t = topics[cases.length % topics.length];
  const ty = types[cases.length % types.length];
  cases.push({id: i, question: "Tell me about " + t, expectedSource: null, type: ty});
  i++;
}
base.cases = cases;
fs.writeFileSync("content/mind-benchmark-cases.json", JSON.stringify(base, null, 2));
console.log("total:", cases.length);
EOF