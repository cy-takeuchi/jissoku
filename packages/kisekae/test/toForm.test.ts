import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import * as guard from "../src/guard.js";
import { FormDefinitionError, toForm } from "../src/toForm.js";
import type { Form } from "../src/types/field.js";
import type { Layout, Properties } from "../src/types/raw.js";

/**
 * `toForm` を実測データに食わせて、出力を検査する。
 *
 * ## なぜこれが一番強いのか
 *
 * `toForm` は同期の純粋関数なので、**実 kintone が返した実物をそのまま
 * 入力にできる**。手で作った入力だと「自分が想定した形」しか通らず、
 * kintone が実際に返す形とずれても気づけない
 * （tsumekae の DECISIONS「手で作ったオブジェクトは
 * 『他種別の混入』を捕まえられない」と同じ話）。
 *
 * ## パスは cwd 相対
 *
 * モノレポ化で `packages/kisekae/fixtures/` に移したらここも直す。
 */

const FIXTURE = "fixtures/form/definition.json";

const measured = (role: "fixture" | "lookupSource") => {
	const parsed: unknown = JSON.parse(readFileSync(FIXTURE, "utf8"));
	const apps = (parsed as { apps: unknown[] }).apps as Array<{
		role: string;
		fields: { properties: Properties };
		layout: { layout: Layout.OneOf[] };
	}>;
	const app = apps.find((a) => a.role === role);
	if (app === undefined) throw new Error(`実測に ${role} がありません`);
	return { properties: app.fields.properties, layout: app.layout.layout };
};

const form: Form = (() => {
	const { properties, layout } = measured("fixture");
	return toForm(properties, layout);
})();

describe("振り分け", () => {
	const unplaced = form.fields.filter((f) => !f.placed);

	test("置かれていないのはプロセス管理系だけ", () => {
		expect(unplaced.map((f) => f.type).sort()).toEqual([
			"CATEGORY",
			"STATUS",
			"STATUS_ASSIGNEE",
		]);
	});

	test("置かれていないものは parent が null", () => {
		for (const item of unplaced) {
			expect(item.parent, `${item.code} に所属がある`).toBeNull();
		}
	});

	/** `enabled` で絞らない。フィールドの内容をそのまま返す */
	test("プロセス管理系は enabled をそのまま持つ", () => {
		for (const item of unplaced) {
			expect(item).toHaveProperty("enabled");
		}
	});

	test("置かれているものが先、置かれていないものが後", () => {
		const firstUnplaced = form.fields.findIndex((f) => !f.placed);
		expect(firstUnplaced).toBeGreaterThan(0);
		expect(form.fields.slice(firstUnplaced).every((f) => !f.placed)).toBe(true);
	});

	test("isPlaced は placed と一致する", () => {
		expect(form.fields.filter(guard.isPlaced)).toEqual(
			form.fields.filter((f) => f.placed),
		);
	});

	test("tables と groups は 1 つずつ", () => {
		expect(form.tables.map((t) => t.code)).toEqual(["subtable"]);
		expect(form.groups.map((g) => g.code)).toEqual(["group"]);
	});

	test("tables / groups は中のフィールドを持たない", () => {
		expect(Object.keys(form.tables[0] ?? {}).sort()).toEqual([
			"code",
			"label",
			"noLabel",
			"type",
		]);
		expect(Object.keys(form.groups[0] ?? {}).sort()).toEqual([
			"code",
			"label",
			"noLabel",
			"openGroup",
			"type",
		]);
	});

	test("fields に SUBTABLE / GROUP は入らない", () => {
		const types = new Set(form.fields.map((f) => f.type));
		for (const type of ["SUBTABLE", "GROUP"]) {
			expect(types.has(type as never), `${type} が fields に入っている`).toBe(
				false,
			);
		}
	});

	test("レイアウト要素は elements に入る", () => {
		expect(form.elements.map((e) => e.type)).toEqual([
			"SPACER",
			"SPACER",
			"LABEL",
			"HR",
			"SPACER",
			"LABEL",
			"HR",
		]);
	});

	/** 実測で LABEL / HR も elementId を持つことが分かっている */
	test("elements は 3 種すべてが elementId を持つ", () => {
		for (const element of form.elements) {
			expect(element, `${element.type} に elementId が無い`).toHaveProperty(
				"elementId",
			);
		}
	});

	test("名前なしスペーサーの elementId は空文字列", () => {
		const spacers = form.elements.filter((e) => e.type === "SPACER");
		expect(spacers.map((s) => s.elementId)).toContain("");
		expect(spacers.map((s) => s.elementId)).toContain("spacerNamed");
	});
});

describe("所属", () => {
	test("サブテーブル内のフィールドに表の所属が付く", () => {
		const inTable = form.fields.filter(guard.isInSubtable);
		expect(inTable).toHaveLength(17);
		for (const field of inTable) {
			expect(field.parent.code).toBe("subtable");
			expect(field.parent.label).toBe("テーブル");
		}
	});

	test("グループ内のフィールドにグループの所属が付く", () => {
		const inGroup = form.fields.filter(guard.isInGroup);
		expect(inGroup.map((f) => f.code)).toEqual(["inGroupText"]);
		expect(inGroup[0]?.parent.code).toBe("group");
	});

	/** グループ内のレイアウト要素にも所属が付く */
	test("グループ内のレイアウト要素にも所属が付く", () => {
		const inGroup = form.elements.filter(guard.isInGroup);
		expect(inGroup.map((e) => e.type)).toEqual(["SPACER", "LABEL", "HR"]);
		for (const element of inGroup) {
			expect(element.parent.code).toBe("group");
		}
	});

	test("トップレベルのフィールドは parent が null", () => {
		const topLevel = form.fields.filter(guard.isTopLevel);
		expect(topLevel.length).toBeGreaterThan(0);
		for (const field of topLevel) {
			expect(field.parent).toBeNull();
		}
	});

	test("置かれているものは所属で 3 つに分かれ、重複しない", () => {
		const inTable = form.fields.filter(guard.isInSubtable).length;
		const inGroup = form.fields.filter(guard.isInGroup).length;
		const topLevel = form.fields.filter(guard.isTopLevel).length;
		expect(inTable + inGroup + topLevel).toBe(
			form.fields.filter(guard.isPlaced).length,
		);
	});

	/** `parent === null` だけで判定すると混ざる */
	test("置かれていないものは isTopLevel を通らない", () => {
		const topLevel = form.fields.filter(guard.isTopLevel);
		expect(topLevel.every((f) => f.placed)).toBe(true);
		expect(form.fields.filter((f) => f.parent === null).length).toBeGreaterThan(
			topLevel.length,
		);
	});

	/** 親のラベルを持つので、消費側がコードから引き直さなくて済む */
	test("所属はラベルを持つ", () => {
		for (const field of form.fields) {
			if (field.parent === null) continue;
			expect(field.parent.label.length).toBeGreaterThan(0);
		}
	});
});

describe("レイアウト順", () => {
	test("fields はレイアウト順（組み込み → 文字列 → …）", () => {
		expect(form.fields.slice(0, 8).map((f) => f.code)).toEqual([
			"レコード番号",
			"作成者",
			"作成日時",
			"更新者",
			"更新日時",
			"singleLineText",
			"singleLineTextRequired",
			"singleLineTextUnique",
		]);
	});

	/** サブテーブルは最後の行なので、その中身も置かれているものの最後に並ぶ */
	test("サブテーブル内のフィールドは置かれているものの末尾に並ぶ", () => {
		const tail = form.fields.filter(guard.isPlaced).slice(-17);
		expect(tail.every((f) => f.parent?.code === "subtable")).toBe(true);
	});
});

describe("ルックアップ", () => {
	test("キーフィールドは lookup を持ち、通常プロパティを持たない", () => {
		const lookups = form.fields.filter((f) => "lookup" in f);
		expect(lookups.map((f) => f.code)).toEqual(["lookupKey"]);
		expect(Object.keys(lookups[0] ?? {}).sort()).toEqual([
			"code",
			"label",
			"lookup",
			"noLabel",
			"parent",
			"placed",
			"required",
			"type",
		]);
	});

	/**
	 * `type` を書き直しているので、絞り込みが効く。
	 * ここが kintone-pretty-fields で壊れていた。
	 */
	test("文字列 1 行で絞るとルックアップも混ざる", () => {
		const texts = form.fields.filter((f) => f.type === "SINGLE_LINE_TEXT");
		expect(texts.map((f) => f.code)).toContain("lookupKey");
		expect(texts.map((f) => f.code)).toContain("singleLineText");
	});

	/**
	 * コピー先は印を持たないが、キーフィールドの fieldMappings が
	 * 同じアプリのフィールドコードで列挙している（実測）。
	 * 元アプリの権限は要らない。
	 */
	test("コピー先は fieldMappings から引ける", () => {
		const key = form.fields.find((f) => f.code === "lookupKey");
		if (key === undefined || !("lookup" in key)) {
			throw new Error("ルックアップのキーフィールドが無い");
		}
		expect(key.lookup.fieldMappings.map((m) => m.field).sort()).toEqual([
			"lookupCopyAmount",
			"lookupCopyName",
		]);
		// コピー先そのものは通常のフィールドとして fields に入っている
		const copy = form.fields.find((f) => f.code === "lookupCopyName");
		expect(copy).not.toHaveProperty("lookup");
	});
});

describe("フィールドの内容をそのまま通す", () => {
	test("parent と placed 以外のキーが properties と一致する", () => {
		const { properties } = measured("fixture");
		for (const field of form.fields) {
			// サブテーブル内は properties のトップレベルに無いので表の中から引く
			const raw =
				properties[field.code] ??
				(() => {
					const table = properties.subtable;
					if (table === undefined || table.type !== "SUBTABLE")
						return undefined;
					return table.fields[field.code];
				})();
			if (raw === undefined)
				throw new Error(`${field.code} が properties に無い`);

			const { parent: _parent, placed: _placed, ...rest } = field;
			const expected =
				"lookup" in raw
					? // ルックアップは type を書き直しているので、そこだけ別に見る
						{ ...raw, type: field.type }
					: raw;
			expect(rest, `${field.code} の内容が変わっている`).toEqual(expected);
		}
	});

	test("派生値を足していない", () => {
		for (const field of form.fields) {
			expect(field).not.toHaveProperty("sortedOptions");
			expect(field).not.toHaveProperty("isLookupCopy");
			expect(field).not.toHaveProperty("table");
			expect(field).not.toHaveProperty("group");
		}
	});
});

describe("フォームから外した組み込みフィールド", () => {
	/**
	 * **実測 2026-09-10。** ルックアップ元アプリのレイアウトは
	 * `key` / `name` / `amount` の 3 行だけで、**組み込みフィールド 5 つが
	 * properties にあってレイアウトに無い**。
	 */
	const source = (() => {
		const { properties, layout } = measured("lookupSource");
		return toForm(properties, layout);
	})();
	const unplaced = source.fields.filter((f) => !f.placed);

	test("プロセス管理が無効なアプリでも整形できる", () => {
		expect(source.fields.filter(guard.isPlaced).map((f) => f.code)).toEqual([
			"key",
			"name",
			"amount",
		]);
		expect(source.tables).toEqual([]);
		expect(source.groups).toEqual([]);
		expect(source.elements).toEqual([]);
	});

	test("組み込み 5 つとプロセス管理系 3 つが置かれていない", () => {
		expect(unplaced.map((f) => f.type).sort()).toEqual([
			"CATEGORY",
			"CREATED_TIME",
			"CREATOR",
			"MODIFIER",
			"RECORD_NUMBER",
			"STATUS",
			"STATUS_ASSIGNEE",
			"UPDATED_TIME",
		]);
		for (const item of unplaced) expect(item.parent).toBeNull();
	});

	test("置かれているものの後に並ぶ", () => {
		expect(source.fields.slice(0, 3).every((f) => f.placed)).toBe(true);
		expect(source.fields.slice(3)).toEqual(unplaced);
	});

	/** プロセス管理系だけが `enabled` を持つ。絞らずそのまま返す */
	test("プロセス管理系は enabled: false のまま返る", () => {
		const process = unplaced.filter(
			(f) =>
				f.type === "CATEGORY" ||
				f.type === "STATUS" ||
				f.type === "STATUS_ASSIGNEE",
		);
		expect(process).toHaveLength(3);
		for (const item of process) {
			expect(item.enabled, `${item.code} が有効になっている`).toBe(false);
		}
	});

	test("組み込みフィールドは enabled を持たない", () => {
		const builtIn = unplaced.filter((f) => f.type === "RECORD_NUMBER");
		expect(builtIn).toHaveLength(1);
		expect(builtIn[0]).not.toHaveProperty("enabled");
	});
});

describe("食い違いは黙って読み飛ばさない", () => {
	/** 根拠は `fixtures/layout-behavior.md`。kintone がレイアウトからの省略を拒否する */
	test("フォームから外せない種別がレイアウトに無ければ落ちる", () => {
		const { properties, layout } = measured("fixture");
		// 行は通常のフィールドを含むものを選ぶ（要素だけの行は省いても食い違わない）
		const row = layout.findIndex(
			(entry) =>
				entry.type === "ROW" &&
				entry.fields.some((f) => f.type === "SINGLE_LINE_TEXT"),
		);
		const subtable = layout.findIndex((entry) => entry.type === "SUBTABLE");
		const group = layout.findIndex((entry) => entry.type === "GROUP");
		for (const index of [row, subtable, group]) {
			expect(index).toBeGreaterThanOrEqual(0);
			expect(() => toForm(properties, layout.toSpliced(index, 1))).toThrow(
				FormDefinitionError,
			);
		}
	});

	test("組み込みフィールドだけの行はレイアウトに無くても落ちない", () => {
		const { properties, layout } = measured("fixture");
		const form = toForm(properties, layout.slice(1));
		expect(form.fields.filter((f) => !f.placed).map((f) => f.type)).toContain(
			"RECORD_NUMBER",
		);
	});

	test("レイアウトが参照するフィールドが properties に無ければ落ちる", () => {
		expect(() =>
			toForm({}, [
				{
					type: "ROW",
					fields: [
						{ type: "SINGLE_LINE_TEXT", code: "missing", size: { width: "1" } },
					],
				},
			]),
		).toThrow(FormDefinitionError);
	});

	test("種別が噛み合わなければ落ちる", () => {
		const { properties } = measured("fixture");
		expect(() =>
			toForm(properties, [
				{ type: "SUBTABLE", code: "singleLineText", fields: [] },
			]),
		).toThrow(/properties では SINGLE_LINE_TEXT です/);
	});

	test("行にサブテーブルが現れたら落ちる", () => {
		const { properties } = measured("fixture");
		expect(() =>
			toForm(properties, [
				{
					type: "ROW",
					fields: [
						{
							type: "SINGLE_LINE_TEXT",
							code: "subtable",
							size: { width: "1" },
						},
					],
				},
			]),
		).toThrow(/行に置けません/);
	});
});
