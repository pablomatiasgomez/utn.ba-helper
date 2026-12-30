// The checksum that zip files need for each file.
function crc32(bytes) {
	let crc = -1;
	for (let byte of bytes) {
		crc ^= byte;
		for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
	}
	return (crc ^ -1) >>> 0;
}

// Packs some text files in a zip, without compressing them. An xlsx is just a zip with xml files inside.
export function createZip(files) {
	let encoder = new TextEncoder();
	let shorts = (...values) => values.flatMap(value => [value & 0xFF, value >>> 8 & 0xFF]);
	let longs = (...values) => values.flatMap(value => [0, 8, 16, 24].map(shift => value >>> shift & 0xFF));
	const DOS_DATE = 0x21; // 1/1/1980, the first date a zip can have.

	let body = [];
	let directory = [];
	let entries = Object.entries(files);
	let push = (target, bytes) => bytes.forEach(byte => target.push(byte));
	entries.forEach(([name, content]) => {
		let nameBytes = encoder.encode(name);
		let contentBytes = encoder.encode(content);
		let offset = body.length;
		let common = [...shorts(20, 0x800, 0, 0, DOS_DATE), ...longs(crc32(contentBytes), contentBytes.length, contentBytes.length), ...shorts(nameBytes.length, 0)];
		push(body, [...longs(0x04034B50), ...common, ...nameBytes]);
		push(body, contentBytes);
		push(directory, [...longs(0x02014B50), ...shorts(20), ...common, ...shorts(0, 0, 0), ...longs(0, offset), ...nameBytes]);
	});
	let end = [...longs(0x06054B50), ...shorts(0, 0, entries.length, entries.length), ...longs(directory.length, body.length), ...shorts(0)];
	return Uint8Array.from([...body, ...directory, ...end]);
}
