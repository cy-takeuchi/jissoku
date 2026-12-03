import { writeFileSync } from "node:fs";
import { createClient, log } from "@jissoku/rig/client";
import { describeError } from "@jissoku/rig/describeError";
import { env } from "@jissoku/rig/env";
import { runScript } from "@jissoku/rig/run";
import type {
	KintoneFormFieldProperty,
	KintoneFormLayout,
	KintoneRestAPIClient,
} from "@kintone/rest-api-client";

/**
 * `updateFormLayout` でレイアウトから要素を省けるかを測る。
 *
 * 「`properties` にあって `layout` に無いもの」がどの種別で起き得るかを決める。
 * 組み込みフィールドとプロセス管理系は実在が分かっている
 * （`fixtures/form/definition.json` のルックアップ元アプリ）。
 * 通常のフィールド・サブテーブル・グループで起き得るかは、
 * 省いたレイアウトを送って受け入れられるかでしか分からない。
 *
 * ## 動作テスト環境だけを触る
 *
 * `preview: true` で読み書きし、**運用環境に反映しない**。
 * ケースごとに元のレイアウトへ戻し、最後に一致を確かめる。
 * 戻せなかったときは落とす（次の `app:build` が作り直すまで
 * 動作テスト環境がずれたままになる）。
 */

const OUT = process.argv[2] ?? "fixtures/layout-behavior.md";

type Layout = KintoneFormLayout.OneOf[];
type Properties = { [code: string]: KintoneFormFieldProperty.OneOf };

type Case = {
	name: string;
	what: string;
	/** 省いたコード。受け入れられたあと、どこに残っているかを見る */
	code: string;
	layout: Layout;
};

type Result = {
	name: string;
	what: string;
	outcome: string;
	inLayout: string;
	inProperties: string;
};

const clone = (layout: Layout): Layout =>
	JSON.parse(JSON.stringify(layout)) as Layout;

/** トップレベルの行から 1 つ省く。行が空になったら行ごと省く */
const withoutRowField = (layout: Layout, code: string): Layout =>
	clone(layout).flatMap((entry): Layout => {
		if (entry.type !== "ROW") return [entry];
		const fields = entry.fields.filter(
			(f) => !("code" in f) || f.code !== code,
		);
		return fields.length === 0 ? [] : [{ ...entry, fields }];
	});

const withoutEntry = (layout: Layout, type: "SUBTABLE" | "GROUP"): Layout =>
	clone(layout).filter((entry) => entry.type !== type);

const withoutSubtableField = (layout: Layout, code: string): Layout =>
	clone(layout).map((entry) =>
		entry.type === "SUBTABLE"
			? { ...entry, fields: entry.fields.filter((f) => f.code !== code) }
			: entry,
	) as Layout;

const layoutCodes = (layout: Layout): Set<string> => {
	const codes = new Set<string>();
	const walkRow = (fields: readonly object[]): void => {
		for (const f of fields) {
			if ("code" in f && typeof f.code === "string") codes.add(f.code);
		}
	};
	for (const entry of layout) {
		if (entry.type === "ROW") walkRow(entry.fields);
		if (entry.type === "SUBTABLE") {
			codes.add(entry.code);
			walkRow(entry.fields);
		}
		if (entry.type === "GROUP") {
			codes.add(entry.code);
			for (const row of entry.layout) walkRow(row.fields);
		}
	}
	return codes;
};

const propertyCodes = (properties: Properties): Set<string> => {
	const codes = new Set<string>();
	for (const p of Object.values(properties)) {
		codes.add(p.code);
		if (p.type === "SUBTABLE") {
			for (const inner of Object.values(p.fields)) codes.add(inner.code);
		}
	}
	return codes;
};

const read = async (client: KintoneRestAPIClient, app: string) => {
	const [fields, layout] = await Promise.all([
		client.app.getFormFields<Properties>({ app, preview: true }),
		client.app.getFormLayout<Layout>({ app, preview: true }),
	]);
	return { properties: fields.properties, layout: layout.layout };
};

const main = async (): Promise<void> => {
	const client = createClient();
	const app = env.fixtureAppId();
	const original = await read(client, app);

	const send = (layout: Layout) => client.app.updateFormLayout({ app, layout });

	// 読んだものをそのまま送れなければ、以降の失敗が「省いたから」なのか分からない
	await send(original.layout);
	log("読んだレイアウトをそのまま送れることを確認しました");

	const subtable = original.layout.find((e) => e.type === "SUBTABLE");
	const group = original.layout.find((e) => e.type === "GROUP");
	if (subtable?.type !== "SUBTABLE" || group?.type !== "GROUP") {
		throw new Error("検証アプリに SUBTABLE と GROUP が要ります");
	}
	const innerCode = subtable.fields[0]?.code;
	if (innerCode === undefined) throw new Error("サブテーブルが空です");

	// 行に置かれた種別を 1 つずつ省く。1 種別で測って全種別を言わないため
	const seen = new Set<string>();
	const rowCases: Case[] = [];
	for (const entry of original.layout) {
		if (entry.type !== "ROW") continue;
		for (const f of entry.fields) {
			if (!("code" in f)) continue;
			const property = original.properties[f.code];
			if (property === undefined) continue;
			const kind =
				"lookup" in property
					? `${property.type}（ルックアップ）`
					: property.type;
			if (seen.has(kind)) continue;
			seen.add(kind);
			rowCases.push({
				name: f.code,
				what: `行の \`${kind}\` を省く`,
				code: f.code,
				layout: withoutRowField(original.layout, f.code),
			});
		}
	}

	const cases: Case[] = [
		...rowCases,
		{
			name: "subtable",
			what: "サブテーブルを丸ごと省く",
			code: subtable.code,
			layout: withoutEntry(original.layout, "SUBTABLE"),
		},
		{
			name: "subtable-field",
			what: "サブテーブルの中のフィールドを 1 つ省く",
			code: innerCode,
			layout: withoutSubtableField(original.layout, innerCode),
		},
		{
			name: "group",
			what: "グループを丸ごと省く",
			code: group.code,
			layout: withoutEntry(original.layout, "GROUP"),
		},
	];

	const restore = async (): Promise<void> => {
		await send(original.layout);
		const restored = await read(client, app);
		if (JSON.stringify(restored.layout) !== JSON.stringify(original.layout)) {
			throw new Error(
				"動作テスト環境のレイアウトを元に戻せませんでした。pnpm run app:build で作り直してください",
			);
		}
		log("動作テスト環境のレイアウトは元のとおりです");
	};

	const results: Result[] = [];
	try {
		for (const c of cases) {
			let outcome: string;
			try {
				await send(c.layout);
				outcome = "受け入れ";
			} catch (error) {
				// 末尾の `(xxxx)` はリクエストごとの ID。残すと実行のたびに差分が出る
				const first = describeError(error).split("\n")[0] ?? "";
				outcome = `拒否: ${first.replace(/\s*\([A-Za-z0-9]+\)$/, "")}`;
			}
			let inLayout = "—";
			let inProperties = "—";
			if (outcome === "受け入れ") {
				const after = await read(client, app);
				inLayout = layoutCodes(after.layout).has(c.code) ? "ある" : "無い";
				inProperties = propertyCodes(after.properties).has(c.code)
					? "ある"
					: "無い";
				await send(original.layout);
			}
			log(
				`  ${c.name}: ${outcome} / layout=${inLayout} / properties=${inProperties}`,
			);
			results.push({
				name: c.name,
				what: c.what,
				outcome,
				inLayout,
				inProperties,
			});
		}
	} catch (error) {
		await restore();
		throw error;
	}
	await restore();

	const lines = [
		"# `updateFormLayout` でレイアウトから省けるもの",
		"",
		"`pnpm run probe:layout` が生成する。手で編集しない。",
		"",
		`実測 ${new Date().toISOString().slice(0, 10)}。動作テスト環境（\`preview: true\`）で、`,
		"要素を 1 つ省いたレイアウトを `updateFormLayout` に送った結果。",
		"「あと」は受け入れられた直後に `getFormLayout` / `getFormFields` を読み直したもの。",
		"",
		"| ケース | 省いたもの | 結果 | あとの layout | あとの properties |",
		"|---|---|---|---|---|",
		...results.map(
			(r) =>
				`| \`${r.name}\` | ${r.what} | ${r.outcome.replaceAll("|", "\\|")} | ${r.inLayout} | ${r.inProperties} |`,
		),
		"",
	];
	writeFileSync(OUT, lines.join("\n"));
	log(`${OUT} に書きました。`);
};

runScript(main);
