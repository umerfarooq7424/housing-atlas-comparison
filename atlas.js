const fieldIds = Object.keys(fields),
  colors = ["#ddf2ec", "#a6e1d0", "#62c8b3", "#259e91", "#08736f", "#123e55"];
$("filters").innerHTML =
  fieldIds
    .map(
      (f, i) =>
        `<label>${["Building type", "Tenure", "Bedrooms", "Year built", "Price tier"][i]}<select id="${f}">${options(fields[f], 0)}</select></label>`,
    )
    .join("") + '<button class="text" onclick="reset()">Reset</button>';
$("state").innerHTML = options(states, "nj");
$("metric").innerHTML = options(labels, 0);
let list = false,
  serial = 0,
  geo,
  other,
  rows,
  sel,
  metric,
  year,
  key;
function reset() {
  fieldIds.forEach((f) => ($(f).value = 0));
  $("metric").value = 0;
  update();
}
function toggle(v = !list) {
  list = v;
  update();
}
function pick(s) {
  $("state").value = s;
  $("tip").hidden = true;
  update();
}
function cell(s, g = geo) {
  return g[s]?.cells[key.slice(2)];
}
function txt(r, i) {
  return r ? num(r[2 + i], 3) : "—";
}
function uncertainty(r, i) {
  let m = moe(r, i);
  return m == null ? "—" : "±" + num(m, 3);
}
function bars(r, ids) {
  return ids
    .map(
      (i) =>
        `<div class="bar"><span>${labels[i]}</span><div class="track"><i style="width:${(100 * r[i + 2]) / Math.max(0.001, ...ids.map((j) => r[j + 2]))}%"></i></div><b>${txt(r, i)}</b></div>`,
    )
    .join("");
}
function details() {
  let r = cell(sel);
  if (!r) return;
  showDialog(
    `<h2>${names[sel]} · reliability</h2><p>Per occupied home, with 90% margins of error. Sample of ${num(r[0])} homes.</p><div class="scroll"><table><thead><tr><th>Indicator</th><th>Mean</th><th>Margin</th><th>Flag</th></tr></thead><tbody>${labels.map((l, i) => `<tr><td>${l}</td><td>${txt(r, i)}</td><td>${uncertainty(r, i)}</td><td>${statusOf(r, i)}</td></tr>`).join("")}</tbody></table></div><p>Price cutoffs in ${year} dollars<br>${cuts(geo[sel].cuts)}</p>`,
  );
}
function renderProfile() {
  const r = cell(sel),
    past = cell(sel, other),
    none =
      '<p class="sub">Fewer than 30 matching homes or no observations. Broaden the filters to see estimates.</p>';
  $("summary").innerHTML = r
    ? `<h3>${labels[metric]} per home</h3><div class="big">${txt(r, metric)}</div><small>90% margin of error &nbsp; ${uncertainty(r, metric)}</small>
 ${statusOf(r, metric) == "Available" ? "" : '<p class="warn">' + statusOf(r, metric) + " · limited precision</p>"}
 ${[...new Set([0, 1, 2])]
   .filter((i) => i !== metric)
   .map(
     (i) =>
       `<div class="row"><span>${labels[i]}</span><strong>${txt(r, i)}</strong></div>`,
   )
   .join("")}
 <div class="row"><span>Sampled homes</span><b>${num(r[0])}</b></div><div class="row"><span>Weighted homes</span><b>${num(r[1])}</b></div>
 <p class="note">Price cutoffs · ${year} dollars<br>${cuts(geo[sel].cuts)}</p><button class="text" onclick="details()">View all margins of error</button>`
    : none +
      '<button class="text" onclick="reset()">Clear housing filters</button>';
  $("age").innerHTML =
    "<h2>Residents by age · " +
    sel.toUpperCase() +
    "</h2><small>Average people per occupied home</small>" +
    (r ? bars(r, [3, 4, 5, 6, 7, 8, 9, 10]) : none);
  $("school").innerHTML =
    "<h2>Students by grade · " +
    sel.toUpperCase() +
    "</h2><small>Average students aged 5–17 per occupied home</small>" +
    (r
      ? bars(r, [11, 14, 12, 15, 13, 16]) +
        '<p class="note">Enrolled includes all school types. Public students are a subset.</p>'
      : none);
  let [a, b] = year == 2024 ? [past, r] : [r, past];
  $("periods").innerHTML =
    `<h2>Survey periods · ${names[sel]}</h2><p class="note">The windows overlap by two years. Differences are descriptive.</p><div class="scroll"><table><thead><tr><th>Per occupied home</th><th>2017–2021</th><th>2020–2024</th><th>Difference</th></tr></thead><tbody>${[...new Set([0, 1, 2, metric])].map((i) => `<tr><td>${labels[i]}</td><td>${txt(a, i)}</td><td>${txt(b, i)}</td><td>${a && b ? num(b[i + 2] - a[i + 2], 3) : "—"}</td></tr>`).join("")}</tbody></table></div>`;
}
function renderMap() {
  const values = rows.filter((s) => cell(s)).map((s) => cell(s)[metric + 2]),
    hi = values[0],
    lo = values.at(-1);
  const colorIndex = (s) =>
    cell(s)
      ? Math.min(
          5,
          Math.floor(((cell(s)[2 + metric] - lo) / (hi - lo || 1)) * 6),
        )
      : -1;
  const ordered = Object.keys(paths).sort((a, b) => (a === sel) - (b === sel));
  const path = ordered
    .map(
      (s) =>
        `<path data-s="${s}" aria-label="${names[s]} ${txt(cell(s), metric)}" class="${s === sel ? "picked" : ""}" d="${paths[s][0]}" fill="${colors[colorIndex(s)] || "#e3e7eb"}"/>`,
    )
    .join("");
  const text = ordered
    .filter((s) => !"dc md de ri ma vt nh ct nj".split(" ").includes(s))
    .map(
      (s) =>
        `<text x="${paths[s][1]}" y="${paths[s][2] + 5}" text-anchor="middle" fill="${colorIndex(s) > 3 ? "white" : "#102e40"}">${s.toUpperCase()}</text>`,
    )
    .join("");
  $("visual").innerHTML =
    `<svg viewBox="-62 0 1030 620" aria-label="State estimates. Use the state selector or table for keyboard access.">${path}${text}</svg><div class="row"><div class="legend">${num(lo, 3)} <span class="key">${colors.map((c) => '<i style="background:' + c + '"></i>').join("")}</span> ${num(hi, 3)} per home</div><button class="text" onclick="pick('pr')">Puerto Rico · ${txt(cell("pr"), metric)}</button></div><p class="note">Select a state to see details. Gray indicates insufficient data. Scale adjusts to filters.</p>`;
  document.querySelectorAll("[data-s]").forEach((p) => {
    const s = p.dataset.s;
    p.onclick = () => pick(s);
    p.onpointermove = (e) => {
      let t = $("tip");
      t.textContent =
        names[s] +
        " · " +
        txt(cell(s), metric) +
        " " +
        uncertainty(cell(s), metric);
      t.hidden = false;
      t.style.left =
        Math.max(5, Math.min(innerWidth - t.offsetWidth - 8, e.clientX + 12)) +
        "px";
      t.style.top = e.clientY - 52 + "px";
    };
    p.onpointerleave = () => ($("tip").hidden = true);
  });
}
function renderTable() {
  $("visual").innerHTML =
    `<div class="scroll"><table><thead><tr><th>Geography</th><th>Per home</th><th>90% MOE</th><th>Sample</th><th>Reliability</th></tr></thead><tbody>${rows.map((s) => `<tr class="${sel === s ? "active" : ""}"><td><button class="text" onclick="pick('${s}')">${names[s]}</button></td><td>${txt(cell(s), metric)}</td><td>${uncertainty(cell(s), metric)}</td><td>${num(cell(s)?.[0])}</td><td>${statusOf(cell(s), metric)}</td></tr>`).join("")}</tbody></table></div>`;
}
async function update() {
  const token = ++serial;
  $("export").disabled = true;
  $("error").textContent = "";
  year = +$("year").value;
  sel = $("state").value;
  metric = +$("metric").value;
  key = fieldIds.map((f) => $(f).value).join("");
  try {
    let res = await Promise.all(
      [year, year === 2024 ? 2021 : 2024].map((y) =>
        load(y + "-" + key.slice(0, 2)),
      ),
    );
    if (token !== serial) return;
    [geo, other] = res;
    rows = Object.keys(states).sort(
      (a, b) => (cell(b)?.[metric + 2] ?? -1) - (cell(a)?.[metric + 2] ?? -1),
    );
    $("view").textContent = list ? "Back to map" : "State rankings";
    $("maphead").textContent = list ? "State comparison" : "State map";
    $("mapBtn").className = list ? "" : "on";
    $("listBtn").className = list ? "on" : "";
    let scroll = $("visual").querySelector(".scroll")?.scrollTop || 0;
    if (list) {
      renderTable();
      $("visual").querySelector(".scroll").scrollTop = scroll;
    } else renderMap();
    renderProfile();
    $("export").disabled = false;
  } catch (e) {
    if (token === serial) fail(e);
  }
}
$("export").onclick = () =>
  csvDownload("atlas-" + year + "-" + key + ".csv", [
    [
      "Geography",
      "Period",
      ...fieldIds,
      "Sample",
      "Weighted homes",
      ...labels,
      ...labels.map((l) => l + " SE"),
      "Selected indicator",
      "Reliability",
    ],
    ...rows.map((s) => [
      names[s],
      year - 4 + "-" + year,
      ...fieldIds.map((f, i) => fields[f][key[i]]),
      ...(cell(s) || Array(36).fill("")),
      labels[metric],
      statusOf(cell(s), metric),
    ]),
  ]);
document.querySelectorAll("select").forEach((el) => (el.onchange = update));
update();
