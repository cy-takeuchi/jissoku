import type { KintoneRestAPIClient } from "@kintone/rest-api-client";
import { describe, expectTypeOf, test } from "vitest";
import type { Api } from "./jsApi.js";

/**
 * `Api.ProcessStatus` を `@kintone/rest-api-client` と突き合わせる。
 *
 * `kintone.app.getStatus()` の公式ドキュメントは戻り値を
 * 「REST API の `revision` を除いたものと同様の値」としか書いていない。
 * 型の出どころが REST のレスポンスなので、REST の型とずれたら気づけるようにする。
 *
 * どちらも実測ではない。落ちたら公式ドキュメントを読み直して決める。
 */

type Official = Awaited<
	ReturnType<KintoneRestAPIClient["app"]["getProcessManagement"]>
>;

type Flatten<T> = { [K in keyof T]: T[K] };

type OfficialState = NonNullable<Official["states"]>[string];

describe("Api.ProcessStatus は REST のレスポンスから revision を除いたもの", () => {
	test("トップレベルのキーは revision だけが違う", () => {
		expectTypeOf<keyof Api.ProcessStatus>().toEqualTypeOf<
			Exclude<keyof Official, "revision">
		>();
		expectTypeOf<Api.ProcessStatus["enable"]>().toEqualTypeOf<
			Official["enable"]
		>();
	});

	/**
	 * 公式ドキュメントは `states.ステータス名.instructions`（作業者向けの説明）を
	 * 載せているが、`@kintone/rest-api-client` 7.0.1 の型にはまだ無い。
	 *
	 * 交差型で乖離の内容を固定する。**公式の型が `instructions` を足したら落ちる。**
	 * 落ちたら交差を消す。
	 */
	test("ステータスは公式の型に instructions を足したもの", () => {
		expectTypeOf<Api.ProcessState>().toEqualTypeOf<
			Flatten<OfficialState & { instructions: string }>
		>();
	});

	test("アクションが一致する", () => {
		expectTypeOf<Api.ProcessAction>().toEqualTypeOf<
			NonNullable<Official["actions"]>[number]
		>();
	});
});
