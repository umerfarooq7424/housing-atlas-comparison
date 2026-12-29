const ids = Object.keys(fields),
  titles = ["Building type", "Tenure", "Bedrooms", "Year built", "Price tier"];
const params = new URLSearchParams(location.hash.slice(1));
const defaults = ["nj", "ny", "pa"];
let chosen = [
  ...new Set(
    (params.get("states") || "")
      .split(",")
      .filter((s) => Object.hasOwn(states, s)),
  ),
];
if (chosen.length < 2) chosen = defaults.slice();
let ref = chosen.includes(params.get("ref")) ? params.get("ref") : chosen[0],
  token = 0;
$("filters").innerHTML =
  ids
    .map(
      (f, i) =>
        `<label>${titles[i]}<select id="${f}">${options(fields[f], params.get("profile")?.[i])}</select></label>`,
    )
    .join("") + '<button class="text" id="reset">Reset filters</button>';
$("metric").innerHTML = options(labels, params.get("metric") || 0);
$("year").value = params.get("year") === "2021" ? 2021 : 2024;
$("scale").value = params.get("scale") === "100" ? 100 : 1;
$("showMoe").checked = params.get("moe") === "1";
function renderPicker() {
  const spare = Object.fromEntries(
    Object.entries(states).filter(([s]) => !chosen.includes(s)),
  );
  $("addState").innerHTML =
    '<option value="">＋ Add a state</option>' + options(spare, "");
  $("addState").disabled = $("all").disabled = chosen.length === 52;
  $("reference").innerHTML = options(
    Object.fromEntries(chosen.map((s) => [s, names[s]])),
    ref,
  );
  $("chips").innerHTML = chosen
    .map(
      (s) =>
        `<button class="chip ${s === ref ? "ref" : ""}" aria-label="Remove ${names[s]}" data-code="${s}" ${chosen.length === 2 ? "disabled" : ""}>${names[s]} ${chosen.length > 2 ? "<span>×</span>" : ""}</button>`,
    )
    .join("");
  $("chips")
    .querySelectorAll("button")
    .forEach(
      (b) =>
        (b.onclick = () => {
          if (chosen.length <= 2) return;
          chosen = chosen.filter((s) => s !== b.dataset.code);
          if (!chosen.includes(ref)) ref = chosen[0];
          renderPicker();
          update();
        }),
    );
  $("message").textContent =
    chosen.length === 2
      ? "Add another state before removing one of the last two."
      : chosen.length +
        " selected. Choose a reference state to measure differences.";
}
$("addState").onchange = (e) => {
  if (e.target.value) chosen.push(e.target.value);
  renderPicker();
  update();
};
$("reference").onchange = (e) => {
  ref = e.target.value;
  renderPicker();
  update();
};
$("all").onclick = () => {
  chosen = Object.keys(states);
  renderPicker();
  update();
};
$("restart").onclick = () => {
  chosen = defaults.slice();
  ref = chosen[0];
  renderPicker();
  update();
};
$("reset").onclick = () => {
  ids.forEach((f) => ($(f).value = 0));
  update();
};
for (const id of [...ids, "year", "metric", "scale", "showMoe"])
  $(id).onchange = update;
async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    $("copy").textContent = "Copied";
    setTimeout(() => ($("copy").textContent = "Copy link"), 1800);
  } catch {
    showDialog(
      '<h2>Comparison link</h2><p>Copy this address to reopen your selection.</p><input aria-label="Comparison link" readonly id="address" style="width:100%">',
    );
    $("address").value = location.href;
    $("address").select();
  }
}
function gap(a, b) {
  if (a == null || b == null) return null;
  return a - b;
}
async function update() {
  const call = ++token,
    year = +$("year").value,
    m = +$("metric").value,
    scale = +$("scale").value,
    k = ids.map((f) => $(f).value).join(""),
    show = $("showMoe").checked;
  const selected = [ref, ...chosen.filter((s) => s !== ref)],
    digits = scale === 1 ? 3 : 1;
  const fmt = (v) => num(v, digits),
    signed = (v) =>
      v == null
        ? "—"
        : (v >= 0.5 * 10 ** -digits ? "+" : "") +
          fmt(Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v);
  $("error").textContent = "";
  $("export").disabled = true;
  const hash =
    "#" +
    new URLSearchParams({
      states: chosen.join(","),
      ref,
      year,
      profile: k,
      metric: m,
      scale,
      moe: +show,
    });
  try {
    history.replaceState(null, "", hash);
  } catch {}
  try {
    let [old, now] = await Promise.all(
      [2021, 2024].map((y) => load(y + "-" + k.slice(0, 2))),
    );
    if (call !== token) return;
    const files = { 2021: old, 2024: now },
      cell = (s, y = year) => files[y][s]?.cells[k.slice(2)],
      val = (s, i = m, y = year) => {
        let r = cell(s, y);
        return r ? r[2 + i] * scale : null;
      },
      margin = (s, i = m, y = year) => {
        let v = moe(cell(s, y), i);
        return v == null ? null : v * scale;
      };
    const base = val(ref),
      max = Math.max(0.000001, ...selected.map((s) => val(s) || 0)),
      unit = scale === 1 ? "per occupied home" : "per 100 occupied homes";
    const chartRows = selected
      .map((s) => {
        let r = cell(s),
          v = val(s),
          diff = gap(v, base),
          status = statusOf(r, m),
          error = margin(s);
        return `<div class="chartrow ${s === ref ? "reference" : ""}"><strong>${names[s]}</strong>
 <div class="rail"><div style="width:${(100 * (v || 0)) / max}%"></div></div>
 <b>${fmt(v)}</b><span class="diff">${s === ref ? "Reference" : signed(diff)}</span><span class="moe">${error == null ? "—" : "±" + fmt(error)}</span>
 <span class="flag ${status === "Available" ? "" : "warn"}">${status}</span></div>`;
      })
      .join("");
    $("chart").innerHTML =
      `<div class="chartrow caption"><span>Geography</span><span>${labels[m]} ${unit}</span><span>Estimate</span><span>vs. ${ref.toUpperCase()}</span><span>90% margin</span><span>Reliability</span></div>${chartRows}`;
    $("context").textContent =
      (base == null
        ? "Reference estimate unavailable. Select another reference state or broaden the filters. "
        : "") +
      "Differences subtract " +
      names[ref] +
      " from each estimate. Dashes indicate missing estimates or margins. Profiles with fewer than 30 sampled homes are withheld.";
    const head =
      "<thead><tr><th>Measure " +
      unit +
      "</th>" +
      selected.map((s) => "<th>" + names[s] + "</th>").join("") +
      "</tr></thead>";
    function line(title, fn, active = false) {
      return (
        '<tr class="' +
        (active ? "active" : "") +
        '"><td>' +
        title +
        "</td>" +
        selected.map((s) => "<td>" + fn(s) + "</td>").join("") +
        "</tr>"
      );
    }
    $("matrix").innerHTML =
      "<table>" +
      head +
      "<tbody>" +
      labels
        .map((l, i) =>
          line(
            l,
            (s) =>
              fmt(val(s, i)) +
              (show && val(s, i) != null
                ? "<small> ± " + fmt(margin(s, i)) + "</small>"
                : ""),
            m === i,
          ),
        )
        .join("") +
      line("Sampled homes", (s) => num(cell(s)?.[0])) +
      line("Weighted homes", (s) => num(cell(s)?.[1])) +
      line(
        "Owner value cutoffs",
        (s) =>
          files[year][s]?.cuts[0].map((v) => "$" + num(v)).join(" / ") || "—",
      ) +
      line(
        "Monthly rent cutoffs",
        (s) =>
          files[year][s]?.cuts[1].map((v) => "$" + num(v)).join(" / ") || "—",
      ) +
      "</tbody></table>";
    $("history").innerHTML =
      `<p class="note">${labels[m]} ${unit}</p><table><thead><tr><th>Geography</th><th>2017–2021</th><th>2020–2024</th><th>Change</th></tr></thead><tbody>${selected.map((s) => `<tr><td>${names[s]}</td>${[2021, 2024].map((y) => "<td>" + fmt(val(s, m, y)) + (show && cell(s, y) ? "<small> ± " + fmt(margin(s, m, y)) + "</small>" : "") + "</td>").join("")}<td>${signed(gap(val(s, m, 2024), val(s, m, 2021)))}</td></tr>`).join("")}</tbody></table>`;
    $("export").onclick = () =>
      csvDownload("comparison-" + year + "-" + k + ".csv", [
        [
          "Geography",
          "Reference state",
          "Period",
          ...titles,
          "Measure",
          "Unit",
          "Estimate",
          "90% margin",
          "Difference vs reference",
          "Sample homes",
          "Weighted homes",
          "Reliability",
        ],
        ...selected.flatMap((s) =>
          [year, year === 2024 ? 2021 : 2024].flatMap((y) =>
            labels.map((label, i) => [
              names[s],
              names[ref],
              y - 4 + "-" + y,
              ...ids.map((f, j) => fields[f][k[j]]),
              label,
              unit,
              val(s, i, y),
              margin(s, i, y),
              gap(val(s, i, y), val(ref, i, y)),
              cell(s, y)?.[0],
              cell(s, y)?.[1],
              statusOf(cell(s, y), i),
            ]),
          ),
        ),
      ]);
    $("export").disabled = false;
  } catch (e) {
    if (call === token) {
      $("chart").textContent =
        $("matrix").textContent =
        $("history").textContent =
          "";
      fail(e);
    }
  }
}
renderPicker();
update();
