import {PAGE} from './PlanSheet.js';

const number = value => String(Math.round(value * 1000) / 1000);
const color = hex => [1, 3, 5].map(i => number(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");
// Pdf fonts only know the western letters, one byte each. That is enough for spanish.
const encode = text => Array.from(text).map(char => char.charCodeAt(0) <= 0xFF ? char : "?").join("").replace(/[\\()]/g, "\\$&");

// Turns a shape into pdf drawing commands. In a pdf the y axis grows upwards.
function getCommands(shape) {
	let y = value => number(PAGE.height - value);
	if (shape.type === "text") return `BT /${shape.isBold ? "F2" : "F1"} ${number(shape.size)} Tf ${color(shape.color)} rg ${number(shape.x)} ${y(shape.y)} Td (${encode(shape.text)}) Tj ET`;

	let path = "";
	if (shape.type === "rect") path = `${number(shape.x)} ${y(shape.y + shape.height)} ${number(shape.width)} ${number(shape.height)} re`;
	if (shape.type === "line") path = shape.points.map(([px, py], i) => `${number(px)} ${y(py)} ${i ? "l" : "m"}`).join(" ");
	if (shape.type === "circle") {
		// There are no circles in a pdf, so we use four curves.
		let {x: cx, y: cy, radius: r} = shape;
		let k = r * 0.5523;
		let curve = (...points) => points.map(([px, py]) => `${number(px)} ${y(py)}`).join(" ") + " c";
		path = [
			`${number(cx + r)} ${y(cy)} m`,
			curve([cx + r, cy + k], [cx + k, cy + r], [cx, cy + r]),
			curve([cx - k, cy + r], [cx - r, cy + k], [cx - r, cy]),
			curve([cx - r, cy - k], [cx - k, cy - r], [cx, cy - r]),
			curve([cx + k, cy - r], [cx + r, cy - k], [cx + r, cy]),
		].join(" ");
	}
	let stroke = shape.stroke || shape.color;
	return [
		shape.fill ? `${color(shape.fill)} rg` : "",
		stroke ? `${color(stroke)} RG ${number(shape.type === "rect" ? 0.6 : shape.width)} w` : "",
		path,
		shape.fill && stroke ? "B" : shape.fill ? "f" : "S",
	].filter(command => !!command).join(" ");
}

// Writes a one page pdf by hand. It has real text, so it can be searched, and we do not need a library.
export function createPdf(shapes) {
	let stream = `1 J 1 j\n${shapes.map(getCommands).join("\n")}`;
	let font = name => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
	let objects = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
		`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
		font("Helvetica"),
		font("Helvetica-Bold"),
	];
	let content = "%PDF-1.4\n";
	let offsets = objects.map((object, i) => {
		let offset = content.length;
		content += `${i + 1} 0 obj\n${object}\nendobj\n`;
		return offset;
	});
	let xref = content.length;
	content += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
	content += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
	return Uint8Array.from(content, char => char.charCodeAt(0));
}
