"use strict";

window.addEventListener("DOMContentLoaded", () => {
	const startButton = document.getElementById("start");
	const resultArea = document.getElementById("results");

	// Blob オブジェクトを受け取り、変換結果の Blob オブジェクトを返す
	// エラー時は null を返す
	async function convertImage(imageFile) {
		try {
			return null;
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
