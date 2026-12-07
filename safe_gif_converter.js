"use strict";

window.addEventListener("DOMContentLoaded", () => {
	const startButton = document.getElementById("start");
	const resultArea = document.getElementById("results");

	// Blob オブジェクトを受け取り、変換結果の Blob オブジェクトを返す
	// エラー時は null を返す
	async function convertImage(imageFile) {
		try {
			const imageUrl = URL.createObjectURL(imageFile);
			const img = await new Promise((resolve) => {
				const imgElem = document.createElement("img");
				imgElem.addEventListener("load", () => resolve(imgElem));
				imgElem.addEventListener("error", () => resolve(null));
				imgElem.src = imageUrl;
			});
			URL.revokeObjectURL(imageUrl);
			if (!img) {
				throw new Error("failed to load image");
			}
			const imgWidth = img.width, imgHeight = img.height;
			if (imgWidth > 0xffff || imgHeight > 0xffff) {
				throw new Error("image too large");
			}
			const canvas = document.createElement("canvas");
			canvas.width = imgWidth;
			canvas.height = imgHeight;
			const canvasContext = canvas.getContext("2d", { willReadFrequently: true });
			canvasContext.globalCompositeOperation = "copy";
			canvasContext.drawImage(img, 0, 0);
			const imageData = canvasContext.getImageData(0, 0, imgWidth, imgHeight);
			const imagePixels = [];
			for (let y = 0; y < imgHeight; y++) {
				for (let x = 0; x < imgWidth; x++) {
					const offset = (y * imgWidth + x) * 4;
					imagePixels.push({
						x,
						y,
						r: imageData.data[offset],
						g: imageData.data[offset + 1],
						b: imageData.data[offset + 2],
						a: imageData.data[offset + 3],
					});
				}
			}
			// ピクセルデータをシャッフルする (インターレース的な効果を期待)
			/*
			for (let i = imagePixels.length - 1; i > 0; i--) {
				const selected = Math.floor(Math.random() * (i + 1));
				const temp = imagePixels[i];
				imagePixels[i] = imagePixels[selected];
				imagePixels[selected] = temp;
			}
			*/
			// ピクセルデータからGIF形式の画像を構築する
			let gifData = "GIF89a";
			gifData += String.fromCharCode(imgWidth & 0xff, imgWidth >> 8);
			gifData += String.fromCharCode(imgHeight & 0xff, imgHeight >> 8);
			gifData += "\x70\x01\x00";
			imagePixels.forEach((pixel) => {
				// Graphic Control Extension
				gifData += "\x21\xf9\x04";
				gifData += pixel.a < 128 ? "\x01" : "\x00";
				gifData += "\x00\x00\x00\x00";
				// Image Block
				gifData += "\x2c";
				gifData += String.fromCharCode(pixel.x & 0xff, pixel.x >> 8);
				gifData += String.fromCharCode(pixel.y & 0xff, pixel.y >> 8);
				gifData += "\x01\x00\x01\x00\x80";
				gifData += String.fromCharCode(pixel.r, pixel.g, pixel.b, 0, 0, 0);
				// Windowsのペイントで作成した圧縮データ
				gifData += "\x08\x04\x00\x01\x04\x04\x00";
			});
			gifData += "\x3b";
			const gifBytes = new Uint8Array(Array.from(gifData, (c) => c.charCodeAt(0)));
			return new Blob([gifBytes], { type: "image/gif" });
		} catch (e) {
			console.error(e);
			return null;
		}
	}

	const prevResultUrls = [];
	let converting = false;

	// File オブジェクトの配列を受け取り、変換処理を行う (返り値なし)
	async function convertFiles(files) {
		if (converting) return;
		converting = true;
		startButton.disabled = true;
		try {
			prevResultUrls.forEach((url) => URL.revokeObjectURL(url));
			prevResultUrls.splice(0);
			while (resultArea.firstChild) resultArea.removeChild(resultArea.firstChild);
			for (let i = 0; i < files.length; i++) {
				const result = await convertImage(files[i]);
				const inputFileName = files[i].name || `image${i}`;
				const outputFileName = inputFileName.replace(/(.)\.[^.]*$/, "$1") + ".gif";
				const li = document.createElement("li");
				const fileNameNode = document.createElement("code");
				fileNameNode.appendChild(document.createTextNode(outputFileName));
				if (result) {
					const url = URL.createObjectURL(result);
					prevResultUrls.push(url);
					const a = document.createElement("a");
					a.setAttribute("href", url);
					a.setAttribute("download", outputFileName);
					a.appendChild(fileNameNode);
					li.appendChild(a);
				} else {
					li.appendChild(fileNameNode);
					li.appendChild(document.createTextNode(" (エラー)"));
				}
				resultArea.appendChild(li);
			}
		} finally {
			converting = false;
			startButton.disabled = false;
		}
	}

	startButton.addEventListener("click", () => {
		if (converting) return;
		const input = document.createElement("input");
		input.setAttribute("type", "file");
		input.setAttribute("multiple", "");
		input.setAttribute("accept", "image/*");
		input.addEventListener("change", () => {
			const files = input.files;
			if (files.length === 0) return;
			convertFiles(files);
		});
		input.click();
	});

	document.body.addEventListener("dragover", (e) => {
		e.preventDefault();
		const itemList = Array.from(e.dataTransfer.items);
		e.dataTransfer.dropEffect = !converting && itemList.some((e) => e.kind === "file") ? "copy" : "none";
	});

	document.body.addEventListener("drop", (e) => {
		e.preventDefault();
		const files = e.dataTransfer.files;
		if (!converting && files.length > 0) convertFiles(files);
	});
});
