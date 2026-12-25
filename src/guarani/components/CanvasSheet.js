import {PAGE} from '../plan/export/PlanSheet.js';

const getFont = (size, isBold) => `${isBold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`;

// Gives back a function that tells how wide a text is.
export function createTextMeasurer() {
	let context = document.createElement("canvas").getContext("2d");
	return (text, size, isBold) => {
		context.font = getFont(size, isBold);
		return context.measureText(text).width;
	};
}

// Paints the shapes of the page on a canvas. Used for the preview and for the png.
export function drawSheetOnCanvas(canvas, shapes, scale) {
	canvas.width = PAGE.width * scale;
	canvas.height = PAGE.height * scale;
	let context = canvas.getContext("2d");
	context.scale(scale, scale);
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, PAGE.width, PAGE.height);
	context.lineCap = "round";
	context.lineJoin = "round";
	shapes.forEach(shape => {
		if (shape.type === "text") {
			context.font = getFont(shape.size, shape.isBold);
			context.fillStyle = shape.color;
			context.fillText(shape.text, shape.x, shape.y);
			return;
		}
		context.beginPath();
		if (shape.type === "rect") context.rect(shape.x, shape.y, shape.width, shape.height);
		if (shape.type === "circle") context.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
		if (shape.type === "line") shape.points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
		if (shape.fill) {
			context.fillStyle = shape.fill;
			context.fill();
		}
		let stroke = shape.stroke || shape.color;
		if (stroke) {
			context.strokeStyle = stroke;
			context.lineWidth = shape.type === "rect" ? 0.6 : shape.width;
			context.stroke();
		}
	});
}
