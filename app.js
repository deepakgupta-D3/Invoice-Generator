const $ = (id) => document.getElementById(id);
const val = (id) => $(id).value.trim();
const esc = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  "₹" +
  (n / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
function addItem(description = "", qty = "", rate = "") {
  const item = document.createElement("div");
  item.className = "item";
  item.innerHTML =
    '<button aria-label="Remove work item">×</button><label>Goods description<textarea></textarea></label><div class="fields"><label>Quantity<input type="number" min="0" step="any"></label><label>Unit<input placeholder="Optional"></label><label>Rate (₹)<input type="number" min="0" step="any"></label></div>';
  const [quantity, unit, price] = item.querySelectorAll("input");
  item.querySelector("textarea").value = description;
  quantity.value = qty;
  price.value = rate;
  item.querySelector("button").onclick = () => {
    item.remove();
    render();
  };
  $("items").append(item);
}
function invoice() {
  const lines = [...document.querySelectorAll(".item")].map((el) => {
    const [qty, unit, rate] = [...el.querySelectorAll("input")].map(
      (i) => i.value,
    );
    return [
      el.querySelector("textarea").value,
      qty,
      unit,
      money(Math.round(rate * 100)),
      Math.round(qty * rate * 100),
    ];
  });
  const subtotal = lines.reduce((sum, line) => sum + line[4], 0);
  const taxes = ["CGST", "SGST", "IGST"]
    .filter((name) => Number(val(name)) > 0)
    .map((name) => {
      const pct = Number(val(name));
      return [name + " (" + pct + "%)", Math.round((subtotal * pct) / 100)];
    });
  return {
    lines,
    summary: [
      ["Taxable amount", subtotal],
      ...taxes,
      ["Total payable", taxes.reduce((sum, t) => sum + t[1], subtotal)],
    ],
  };
}
const supplier = "S K Paint Contractor";
const locationText = "129, I Block, Saraswati Enclave, Gurugram – 122001";
const bankRows = () => [
  ["Bank name", "The Jammu & Kashmir Bank Ltd"],
  ["Branch", "Bhuteshwar Mandir Chowk, Gurgaon"],
  ["A/C No.", "0471010100001959"],
  ["IFSC Code", "JAKA0GURGAON"],
];
function fiscalYear(date) {
  const [year, month] = date.split("-").map(Number);
  const start = month < 4 ? year - 1 : year;
  return start + "-" + String(start + 1).slice(-2);
}
function updateNumber() {
  const date = val("date");
  $("period").textContent = date ? fiscalYear(date) + "/" : "—/";
  $("num").value = date && $("serial").checkValidity()
    ? fiscalYear(date) + "/" + val("serial").padStart(3, "0")
    : "";
}
const shipping = () => ($("same").checked ? val("address") : val("ship"));
const shippingState = () =>
  $("same").checked ? val("state") : val("shipState");
const formattedDate = () => val("date").split("-").reverse().join("/");
function render() {
  updateNumber();
  const conflict =
    Number(val("IGST")) > 0 &&
    (Number(val("CGST")) > 0 || Number(val("SGST")) > 0);
  $("conflict").hidden = !conflict;
  $("shipStateLabel").hidden = $("shipLabel").hidden = $("same").checked;
  $("shipState").disabled = $("same").checked;
  if (conflict) {
    $("paper").textContent =
      "Resolve the GST rate conflict to preview this invoice.";
  } else if (!val("num")) {
    $("paper").textContent = "Enter an invoice date and positive serial number to preview the invoice.";
  } else {
    $("paper").replaceChildren(...invoicePages());
  }
}
$("next").onclick = () => {
  if (!val("date")) {
    $("date").reportValidity();
    return;
  }
  if (!$("serial").reportValidity()) return;
  $("serial").value = "";
  $("customer").value =
    $("gstin").value =
    $("address").value =
    $("ship").value =
      "";
  $("state").value = $("shipState").value = "";
  $("same").checked = true;
  $("items").replaceChildren();
  addItem();
  render();
};
$("add").onclick = () => {
  addItem();
  render();
};
$("gstin").oninput = () => {
  $("gstin").value = $("gstin").value.toUpperCase();
  $("state").value = val("gstin").match(/^\d{2}/)?.[0] || "";
};
$("clearIGST").onclick = () => {
  $("IGST").value = "";
  render();
};
$("clearLocal").onclick = () => {
  $("CGST").value = $("SGST").value = "";
  render();
};
function formatCustomerName(text) {
  return text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, part => part.toUpperCase());
}
function formatDescription(text) {
  return text.toLowerCase().replace(/\p{L}/u, letter => letter.toUpperCase());
}
document.addEventListener("input", event => {
  const field = event.target;
  if (field.id === "customer" || field.matches(".item textarea")) {
    const start = field.selectionStart;
    const end = field.selectionEnd;
    field.value = field.id === "customer"
      ? formatCustomerName(field.value)
      : formatDescription(field.value);
    field.setSelectionRange(start, end);
  }
  render();
});
// Clear editable fields even when the browser restores form values on reload.
for (const input of document.querySelectorAll(".editor input")) {
  input.value = "";
  if (input.type === "checkbox") input.checked = false;
}
for (const textarea of document.querySelectorAll(".editor textarea")) textarea.value = "";
const today = new Date();
$("date").value = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");
addItem();
render();

function validInvoice() {
  if (!$("conflict").hidden) {
    $("conflict").scrollIntoView({ block: "center" });
    $("clearIGST").focus();
    return false;
  }
  for (const input of document.querySelectorAll(".editor input")) {
    if (!input.reportValidity()) return false;
  }
  return true;
}

$("print").onclick = () => {
  if (validInvoice()) window.print();
};
function invoiceFile() {
  const pages = [...$("paper").querySelectorAll("canvas")];
  return new File(
    [makePdf(pages)],
    "Invoice-" + val("num").replaceAll("/", "-") + ".pdf",
    { type: "application/pdf" },
  );
}
$("download").onclick = () => {
  if (!validInvoice()) return;
  const file = invoiceFile();
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

$("share").onclick = async () => {
  const hint = $("shareHint");
  hint.hidden = true;
  if (!validInvoice()) return;
  try {
    const data = { files: [invoiceFile()] };
    if (navigator.share && navigator.canShare?.(data)) {
      await navigator.share(data);
      return;
    }
  } catch (error) {
    if (error.name === "AbortError") return;
  }
  hint.textContent =
    "Use Download PDF, then open your WhatsApp chat and attach the PDF as a document.";
  hint.hidden = false;
};
