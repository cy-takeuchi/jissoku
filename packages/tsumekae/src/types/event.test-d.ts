import { describe, expectTypeOf, test } from "vitest";
import type {
	EventOf,
	KintoneEventMap,
	KintoneEventName,
	UnknownKintoneEvent,
} from "./event.js";
import type {
	CreateRecord,
	EditingRecord,
	EditingRecordWithMeta,
	SavedRecordWithMeta,
} from "./record.js";

/**
 * イベント名から event の形が引けることを確かめる。
 *
 * これが機能しないなら、6 つのプラグインが手書きしている
 * 各プラグインが手書きしているイベント型を置き換えられない。
 */

describe("show 系", () => {
	test("詳細画面は recordId が number で record は Saved", () => {
		type E = EventOf<"app.record.detail.show">;
		expectTypeOf<E["recordId"]>().toEqualTypeOf<number>();
		expectTypeOf<E["record"]>().toEqualTypeOf<SavedRecordWithMeta>();
		expectTypeOf<E["appId"]>().toEqualTypeOf<number>();
	});

	test("編集画面の show はまだ Saved", () => {
		type E = EventOf<"app.record.edit.show">;
		expectTypeOf<E["record"]>().toEqualTypeOf<SavedRecordWithMeta>();
	});

	test("作成画面は recordId を持たず reuse を持つ", () => {
		type E = EventOf<"app.record.create.show">;
		expectTypeOf<E["reuse"]>().toEqualTypeOf<boolean>();
		expectTypeOf<E["record"]>().toEqualTypeOf<CreateRecord>();
		// @ts-expect-error 作成画面に recordId は無い
		type _ = E["recordId"];
	});

	test("一覧画面は実測で見つかったキーを持つ", () => {
		type E = EventOf<"app.record.index.show">;
		expectTypeOf<E["viewName"]>().toEqualTypeOf<string>();
		expectTypeOf<E["offset"]>().toEqualTypeOf<number>();
		expectTypeOf<E["size"]>().toEqualTypeOf<number>();
		expectTypeOf<E["date"]>().toEqualTypeOf<string | null>();
		expectTypeOf<E["records"]>().toEqualTypeOf<SavedRecordWithMeta[]>();
	});

	test("モバイル版も同じ形で引ける", () => {
		type E = EventOf<"mobile.app.record.detail.show">;
		expectTypeOf<E["record"]>().toEqualTypeOf<SavedRecordWithMeta>();
	});
});

describe("submit 系", () => {
	test("編集の submit は Editing のレコードを持つ", () => {
		type E = EventOf<"app.record.edit.submit">;
		expectTypeOf<E["record"]>().toEqualTypeOf<EditingRecordWithMeta>();
	});

	test("作成の submit はシステムフィールドを持たないレコード", () => {
		type E = EventOf<"app.record.create.submit">;
		expectTypeOf<E["record"]>().toEqualTypeOf<CreateRecord>();
	});

	test("submit の error は optional", () => {
		type E = EventOf<"app.record.edit.submit">;
		expectTypeOf<E["error"]>().toEqualTypeOf<string | undefined>();
	});

	test("submit.success の recordId は string（他は number）", () => {
		expectTypeOf<
			EventOf<"app.record.edit.submit.success">["recordId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.create.submit.success">["recordId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.edit.submit">["recordId"]
		>().toEqualTypeOf<number>();
	});

	test("submit.success は record を持つ（url ではない）", () => {
		type E = EventOf<"app.record.create.submit.success">;
		expectTypeOf<E["record"]>().toEqualTypeOf<SavedRecordWithMeta>();
		// @ts-expect-error url は存在しない
		type _ = E["url"];
	});
});

describe("一覧のインライン編集（2026-09-05 実測）", () => {
	test("show の recordId は string。編集画面（number）と違う", () => {
		expectTypeOf<
			EventOf<"app.record.index.edit.show">["recordId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.edit.show">["recordId"]
		>().toEqualTypeOf<number>();
	});

	test("change も appId / recordId が string", () => {
		type E = EventOf<"app.record.index.edit.change.singleLineText">;
		expectTypeOf<E["appId"]>().toEqualTypeOf<string>();
		expectTypeOf<E["recordId"]>().toEqualTypeOf<string>();
	});

	test("submit は appId まで string。編集画面の submit は number", () => {
		expectTypeOf<
			EventOf<"app.record.index.edit.submit">["appId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.index.edit.submit">["recordId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.edit.submit">["appId"]
		>().toEqualTypeOf<number>();
	});
});

describe("プロセス管理（2026-09-05 実測）", () => {
	test("appId も recordId も持たない", () => {
		type E = EventOf<"app.record.detail.process.proceed">;
		// @ts-expect-error 実測では envelope に appId が無かった
		type _appId = E["appId"];
		// @ts-expect-error 実測では envelope に recordId が無かった
		type _recordId = E["recordId"];
	});

	test("action / status / nextStatus は文字列ではなくオブジェクト", () => {
		type E = EventOf<"app.record.detail.process.proceed">;
		expectTypeOf<E["action"]>().toEqualTypeOf<{ value: string }>();
		expectTypeOf<E["status"]>().toEqualTypeOf<{ value: string }>();
		expectTypeOf<E["nextStatus"]>().toEqualTypeOf<{ value: string }>();
	});
});

describe("モバイル（2026-09-05 実測）", () => {
	test("submit.success の appId は文字列。PC は number", () => {
		expectTypeOf<
			EventOf<"mobile.app.record.create.submit.success">["appId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"mobile.app.record.edit.submit.success">["appId"]
		>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.create.submit.success">["appId"]
		>().toEqualTypeOf<number>();
	});

	test("change と submit は PC と同形だった", () => {
		expectTypeOf<
			EventOf<"mobile.app.record.edit.change.singleLineText">["recordId"]
		>().toEqualTypeOf<number>();
		expectTypeOf<
			EventOf<"mobile.app.record.edit.submit">["appId"]
		>().toEqualTypeOf<number>();
	});

	test("編集画面の record だけ Editing。PC とも詳細画面とも違う", () => {
		expectTypeOf<
			EventOf<"mobile.app.record.edit.show">["record"]
		>().toEqualTypeOf<EditingRecordWithMeta>();
		expectTypeOf<
			EventOf<"app.record.edit.show">["record"]
		>().toEqualTypeOf<SavedRecordWithMeta>();
		expectTypeOf<
			EventOf<"mobile.app.record.detail.show">["record"]
		>().toEqualTypeOf<SavedRecordWithMeta>();
	});
});

describe("削除の成功（2026-12-03 実測）", () => {
	type Names =
		| "app.record.detail.delete.submit.success"
		| "mobile.app.record.detail.delete.submit.success"
		| "app.record.index.delete.submit.success";

	test("record を持たない。キーは type / appId / recordId だけ", () => {
		expectTypeOf<keyof EventOf<Names>>().toEqualTypeOf<
			"type" | "appId" | "recordId"
		>();
	});

	test("recordId は string。削除の直前は number", () => {
		expectTypeOf<EventOf<Names>["recordId"]>().toEqualTypeOf<string>();
		expectTypeOf<
			EventOf<"app.record.detail.delete.submit">["recordId"]
		>().toEqualTypeOf<number>();
	});

	test("appId はモバイルでも number。保存の成功はモバイルだけ文字列", () => {
		expectTypeOf<EventOf<Names>["appId"]>().toEqualTypeOf<number>();
		expectTypeOf<
			EventOf<"mobile.app.record.edit.submit.success">["appId"]
		>().toEqualTypeOf<string>();
	});
});

describe("削除（2026-09-05 実測）", () => {
	test("record を持つ。当初は持たないと書いていた", () => {
		expectTypeOf<
			EventOf<"app.record.detail.delete.submit">["record"]
		>().toEqualTypeOf<SavedRecordWithMeta>();
	});

	test("3 経路とも同形。一覧からの削除も recordId は number", () => {
		expectTypeOf<
			EventOf<"app.record.index.delete.submit">["recordId"]
		>().toEqualTypeOf<number>();
		expectTypeOf<
			EventOf<"mobile.app.record.detail.delete.submit">["recordId"]
		>().toEqualTypeOf<number>();
		// 一覧のインライン編集は文字列だった。一覧だから文字列、ではない
		expectTypeOf<
			EventOf<"app.record.index.edit.show">["recordId"]
		>().toEqualTypeOf<string>();
	});
});

describe("change 系", () => {
	test("フィールドコードが埋まったイベント名を引ける", () => {
		type E = EventOf<"app.record.edit.change.singleLineText">;
		expectTypeOf<E["record"]>().toEqualTypeOf<EditingRecordWithMeta>();
		expectTypeOf<E["changes"]["row"]>().not.toBeNever();
	});

	test("changes.type は在るとは限らず、在れば 3 種のどれか（2026-12-03 実測）", () => {
		type E = EventOf<"app.record.edit.change.subtable">;
		expectTypeOf<E["changes"]["type"]>().toEqualTypeOf<
			"UI_ADD_ROW" | "UI_DELETE_ROW" | "API_UPDATE_TABLE" | undefined
		>();
	});

	test("recordId の有無が画面で違う（2026-09-05 実測）", () => {
		// 作成画面の change は recordId を持たない
		type Create = EventOf<"app.record.create.change.singleLineText">;
		// @ts-expect-error 実測では create.change に recordId が無かった
		type _ = Create["recordId"];

		// 編集画面は持つ
		expectTypeOf<
			EventOf<"app.record.edit.change.singleLineText">["recordId"]
		>().toEqualTypeOf<number>();
	});

	test("作成画面の change は CreateRecord", () => {
		type E = EventOf<"app.record.create.change.foo">;
		expectTypeOf<E["record"]>().toEqualTypeOf<CreateRecord>();
	});
});

describe("保存済みのレコードは $id / $revision を string として読める", () => {
	// 実測（fixtures/measured.json）で、作成画面系以外のイベントの record は
	// すべて $id / $revision を持っていた。as を使わずに updateRecord へ渡せること
	test("詳細・編集・印刷・保存完了・削除・プロセス管理", () => {
		const names = [
			"app.record.detail.show",
			"mobile.app.record.detail.show",
			"app.record.print.show",
			"app.record.edit.show",
			"mobile.app.record.edit.show",
			"app.record.index.edit.show",
			"app.record.edit.change.singleLineText",
			"mobile.app.record.edit.change.singleLineText",
			"app.record.index.edit.change.singleLineText",
			"app.record.edit.submit",
			"mobile.app.record.edit.submit",
			"app.record.index.edit.submit",
			"app.record.create.submit.success",
			"app.record.edit.submit.success",
			"app.record.index.edit.submit.success",
			"app.record.detail.delete.submit",
			"app.record.index.delete.submit",
			"app.record.detail.process.proceed",
		] as const;
		type Names = (typeof names)[number];
		type Ids = {
			[N in Names]: EventOf<N>["record"]["$id"]["value"];
		}[Names];
		type Revisions = {
			[N in Names]: EventOf<N>["record"]["$revision"]["value"];
		}[Names];
		expectTypeOf<Ids>().toEqualTypeOf<string>();
		expectTypeOf<Revisions>().toEqualTypeOf<string>();
	});

	test("一覧画面の records も 1 件ずつ読める", () => {
		type E = EventOf<"app.record.index.show">;
		expectTypeOf<
			E["records"][number]["$id"]["value"]
		>().toEqualTypeOf<string>();
	});

	test("作成画面系は持たない。$id / $revision を保証しない", () => {
		expectTypeOf<
			EventOf<"app.record.create.show">["record"]
		>().not.toMatchTypeOf<SavedRecordWithMeta>();
		expectTypeOf<
			EventOf<"app.record.create.submit">["record"]
		>().not.toMatchTypeOf<SavedRecordWithMeta>();
		expectTypeOf<
			EventOf<"app.record.create.change.foo">["record"]
		>().not.toMatchTypeOf<SavedRecordWithMeta>();
	});
});

describe("未知イベントの退避口", () => {
	test("マップに無い名前は緩い型になる", () => {
		expectTypeOf<
			EventOf<"kintone.が.将来.追加する.イベント">
		>().toEqualTypeOf<UnknownKintoneEvent>();
	});

	test("既知のイベント名は退避口にならない", () => {
		expectTypeOf<
			EventOf<"app.record.detail.show">
		>().not.toEqualTypeOf<UnknownKintoneEvent>();
	});
});

describe("kintone.events.on が絞り込めること", () => {
	test("単一のイベント名", () => {
		kintone.events.on("app.record.detail.show", (event) => {
			expectTypeOf(event.recordId).toEqualTypeOf<number>();
			expectTypeOf(event.record).toEqualTypeOf<SavedRecordWithMeta>();
			return event;
		});
	});

	test("配列で渡すとユニオンになる", () => {
		kintone.events.on(
			["app.record.detail.show", "app.record.edit.show"],
			(event) => {
				expectTypeOf(event.recordId).toEqualTypeOf<number>();
				expectTypeOf(event.record).toEqualTypeOf<SavedRecordWithMeta>();
				return event;
			},
		);
	});

	test("submit では error を足して返せる", () => {
		kintone.events.on("app.record.edit.submit", (event) => {
			return { ...event, error: "保存できません" };
		});
	});

	test("未知のイベント名も渡せる", () => {
		kintone.events.on("将来の.新しい.イベント", (event) => {
			expectTypeOf(event.type).toEqualTypeOf<string>();
			return event;
		});
	});
});

describe("kintone.app.record", () => {
	test("get() は Editing のレコードを返す", () => {
		const result = kintone.app.record.get();
		if (result === null) return;
		expectTypeOf(result.record).toEqualTypeOf<EditingRecord>();
	});

	test("set() は disabled / error を受け付ける", () => {
		kintone.app.record.set({
			record: {
				singleLineText: {
					type: "SINGLE_LINE_TEXT",
					value: "a",
					disabled: true,
					error: "だめ",
				},
			},
		});
	});

	test("set() は type を省略できない", () => {
		kintone.app.record.set({
			record: {
				// @ts-expect-error type が無いと実行時に「type が不正です」で落ちる（実測）
				singleLineText: { value: "a" },
			},
		});
	});

	test("set() は部分更新できる。変えたいフィールドだけでよい", () => {
		kintone.app.record.set({
			record: { singleLineText: { type: "SINGLE_LINE_TEXT", value: "a" } },
		});
	});
});

describe("イベント名の網羅", () => {
	test("主要なイベントがマップに含まれている", () => {
		expectTypeOf<"app.record.detail.show">().toMatchTypeOf<KintoneEventName>();
		expectTypeOf<"app.record.create.submit">().toMatchTypeOf<KintoneEventName>();
		expectTypeOf<"mobile.app.record.index.show">().toMatchTypeOf<KintoneEventName>();
		expectTypeOf<"portal.show">().toMatchTypeOf<KintoneEventName>();
		expectTypeOf<"app.report.show">().toMatchTypeOf<KintoneEventName>();
	});
});

/**
 * マップのキーと、そのイベントの `type` が一致していること。
 *
 * ## なぜ要るか
 *
 * `KintoneEventMap` は 1 エントリにつきイベント名を 2 回書く。
 *
 * ```ts
 * "app.record.edit.show": EditShowEvent<"app.record.edit.show">;
 * ```
 *
 * 約 40 エントリあり、**型引数を打ち間違えても tsc は通る。**
 * 通ったうえで、利用者の `event.type` が別の名前のリテラルになる。
 *
 * ```ts
 * kintone.events.on("app.record.edit.show", (event) => {
 *   event.type;  // "app.record.create.show" と言われる
 * });
 * ```
 *
 * 上の「主要なイベント」は 5 件の**存在**しか見ていないので、
 * 取り違えは 1 つも捕まらない。
 *
 * 名前は `events.on` に渡すリテラルであり、`type` で分岐するのは
 * kintone カスタマイズの基本形なので、ここがずれると実害が出る。
 *
 * ## 1 式で全件見る
 *
 * 個別に書くと、エントリを足したときに書き忘れる。
 * マップ型で回して、食い違ったキーだけを残す。
 */
type MismatchedEventNames = {
	[Name in KintoneEventName]: KintoneEventMap[Name] extends { type: Name }
		? never
		: Name;
}[KintoneEventName];

describe("マップのキーと event.type が一致する", () => {
	test("食い違っているイベントが 1 つも無い", () => {
		expectTypeOf<MismatchedEventNames>().toEqualTypeOf<never>();
	});

	/**
	 * 空振りでないことの当たり。
	 *
	 * 検査が `never` を返すだけなら、マップが空でも通ってしまう。
	 * 実際に型引数を取り違えたものを作って、それが拾われることを見る。
	 */
	test("取り違えを実際に拾える", () => {
		type Broken = {
			"app.record.detail.show": EventOf<"app.record.create.show">;
		};
		type Detected = {
			[Name in keyof Broken]: Broken[Name] extends { type: Name }
				? never
				: Name;
		}[keyof Broken];
		expectTypeOf<Detected>().toEqualTypeOf<"app.record.detail.show">();
	});
});
