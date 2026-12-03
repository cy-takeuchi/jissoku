import { describe, expectTypeOf, test } from "vitest";
import { isInGroup, isInSubtable, isPlaced, isTopLevel } from "./guard.js";
import type { Element, Field, Parent } from "./types/field.js";

/**
 * ガードが `filter` を通して絞れることを縛る。
 *
 * **ここがガードの存在理由そのもの。**
 * 入れ子の判別子（`f.parent.type`）は型述語推論で埋まらないので
 * （実測。`filter((f) => f.parent?.type === "SUBTABLE")` は絞れない）、
 * 所属のガードを出している。
 *
 * 消費側で実害が出ていたのもここ ── `f.table!` の `biome-ignore` と、
 * `code` の一致だけで `InSubtable` だと言い切る嘘の型述語。
 */

declare const fields: Field.OneOf[];
declare const elements: Element.OneOf[];

type SubtableParent = Extract<Parent, { type: "SUBTABLE" }>;
type GroupParent = Extract<Parent, { type: "GROUP" }>;

describe("所属で絞れる", () => {
	test("サブテーブル内に絞ると parent が非 null になる", () => {
		const inTable = fields.filter(isInSubtable);
		expectTypeOf(inTable).toEqualTypeOf<
			Array<Field.InSubtable & { parent: SubtableParent }>
		>();
		// `!` なしで親のコードとラベルに触れる
		expectTypeOf(inTable[0]).toExtend<
			{ parent: { code: string; label: string } } | undefined
		>();
	});

	test("グループ内に絞ると parent が非 null になる", () => {
		const inGroup = fields.filter(isInGroup);
		expectTypeOf(inGroup).toEqualTypeOf<
			Array<Field.OneOf & { parent: GroupParent }>
		>();
	});

	test("トップレベルに絞ると parent が null になり、置かれていないものが落ちる", () => {
		const topLevel = fields.filter(isTopLevel);
		expectTypeOf(topLevel).toEqualTypeOf<
			Array<Exclude<Field.OneOf, { placed: false }> & { parent: null }>
		>();
		expectTypeOf<
			Extract<(typeof topLevel)[number], { type: "CATEGORY" }>
		>().toEqualTypeOf<never>();
		expectTypeOf<(typeof topLevel)[number]["placed"]>().toEqualTypeOf<true>();
	});
});

describe("置かれているかで絞れる", () => {
	test("プロセス管理系が落ち、placed が true になる", () => {
		const placed = fields.filter(isPlaced);
		expectTypeOf<(typeof placed)[number]["placed"]>().toEqualTypeOf<true>();
		expectTypeOf<
			Extract<
				(typeof placed)[number],
				{ type: "CATEGORY" | "STATUS" | "STATUS_ASSIGNEE" }
			>
		>().toEqualTypeOf<never>();
	});

	test("組み込みフィールドは置かれている側だけが残る", () => {
		const placed = fields.filter(isPlaced);
		expectTypeOf<
			Extract<(typeof placed)[number], { type: "RECORD_NUMBER" }>
		>().toEqualTypeOf<Extract<Field.RecordNumber, { placed: true }>>();
	});

	/** 置かれていることが要る処理の引数に、絞っていないものを渡せない */
	test("置かれていないものは置かれているものの型に渡せない", () => {
		type PlacedField = Extract<Field.OneOf, { placed: true }>;
		expectTypeOf<Field.Category>().not.toExtend<PlacedField>();
		expectTypeOf<Field.OneOf>().not.toExtend<PlacedField>();
	});
});

describe("レイアウト要素にも効く", () => {
	/** スペーサーの所属グループを引くのは消費側の実需 */
	test("グループ内のレイアウト要素に絞れる", () => {
		const inGroup = elements.filter(isInGroup);
		expectTypeOf(inGroup).toEqualTypeOf<
			Array<Element.OneOf & { parent: GroupParent }>
		>();
	});

	/**
	 * **レイアウト要素はサブテーブルに入らない**（実測でも入っていない）。
	 * `Extract<T, Field.InSubtable>` が `never` になるので、
	 * 「あり得ない」が型に出る。
	 */
	test("レイアウト要素をサブテーブルで絞ると never になる", () => {
		const inTable = elements.filter(isInSubtable);
		expectTypeOf(inTable).toEqualTypeOf<never[]>();
	});
});

describe("サブテーブルに入れられない種別は落ちる", () => {
	/**
	 * 組み込みフィールドと関連レコード一覧はサブテーブルに入らない。
	 * `isInSubtable` の戻りからも落ちる。
	 */
	test("組み込みフィールドは isInSubtable の結果に現れない", () => {
		const inTable = fields.filter(isInSubtable);
		expectTypeOf<
			Extract<(typeof inTable)[number], { type: "RECORD_NUMBER" }>
		>().toEqualTypeOf<never>();
		expectTypeOf<
			Extract<(typeof inTable)[number], { type: "REFERENCE_TABLE" }>
		>().toEqualTypeOf<never>();
	});

	test("値を持つフィールドは残る", () => {
		const inTable = fields.filter(isInSubtable);
		expectTypeOf<
			Extract<(typeof inTable)[number], { type: "CHECK_BOX" }>
		>().toEqualTypeOf<Field.CheckBox & { parent: SubtableParent }>();
	});
});
