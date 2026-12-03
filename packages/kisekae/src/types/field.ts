import type { Layout, LookupConfig, Property } from "./raw.js";

/**
 * 整形後のフォーム定義。kisekae が返す形。
 *
 * `Raw`（`getFormFields` / `getFormLayout` が返す形）に対して、
 * この層がやることは 2 つだけ。
 *
 *  1. **所属を必須のプロパティにする**（`parent` と `placed`）。親のラベルも持つ
 *  2. **ルックアップを種別ごとに分ける**
 *
 * それ以外はフィールドの内容をそのまま通す。
 * `sortedOptions` のような派生値は持たない
 * （`docs/DECISIONS.md`「2. 返り値の形」の「派生値を持たない」）。
 *
 * ## `Raw` との差分は交差型で書く
 *
 * `Property.SingleLineText & { placed: true; parent: FieldParent }` の形。
 * 全種別を書き下すと `Raw` と二重管理になり、しかも
 * **どちらが正か機械で言えなくなる**（`Raw` は公式と実測の両方で縛られている）。
 *
 * 条件型で導出はしない。tsumekae の CLAUDE.md が禁じている
 * 「ホバー表示とエラーメッセージが壊れる導出」（kintone-typeguard が
 * `FFF<A,B,C,D>` で失敗した道）に当たる。交差型はそれには当たらない。
 *
 * 差分が `parent` と `placed` だけであることは `field.test-d.ts` が縛っている。
 */

/** 親のテーブル / グループ。`label` を持つので消費側がコードから引き直さなくて済む */
export type Parent =
	| { type: "SUBTABLE"; code: string; label: string }
	| { type: "GROUP"; code: string; label: string };

/**
 * 所属。
 *
 * **`null` だけでは「トップレベルに置かれている」と言えない。**
 * フォームに置かれていないフィールドも `null` を持つ。
 * 区別は `placed` で行う（`guard.isTopLevel` は両方を見る）。
 */
export type FieldParent = Parent | null;

/**
 * テーブル内になり得ないものの所属。
 *
 * サブテーブルの中身は 17 種のフィールドだけで、
 * 組み込みフィールド・`REFERENCE_TABLE`・レイアウト要素は入らない
 * （公式の型の `InSubtable` が `Exclude` していて、実測でも一致した）。
 * その事実を型に出す。
 */
export type ElementParent = Extract<Parent, { type: "GROUP" }> | null;

/**
 * フォームから外せる組み込みフィールドの置かれ方。
 *
 * `updateFormLayout` がレイアウトからの省略を受け入れるのは
 * 組み込みフィールド 5 種だけ（`fixtures/layout-behavior.md`）。
 * 置かれていないものに所属は無いので、2 つの組でしか現れない。
 */
export type BuiltinPlacement =
	| { placed: true; parent: ElementParent }
	| { placed: false; parent: null };

/**
 * ルックアップのキーフィールドを種別ごとに分けたもの（所属を付ける前）。
 *
 * ## なぜ分けるのか
 *
 * 公式の型は `type: "NUMBER" | "SINGLE_LINE_TEXT"` の 1 つのメンバで表すが、
 * **判別子が 2 値のメンバが混ざるとユニオン全体が判別ユニオンでなくなり、
 * TypeScript の型述語推論が死ぬ**（`docs/DECISIONS.md`「7. ルックアップ」）。
 *
 * ```
 * (A | B)[].filter((f) => f.type === "A")      → A[]        絞れる
 * (A | B | L)[].filter((f) => f.type === "A")  → (A|B|L)[]  絞れない
 * ```
 *
 * kintone-pretty-fields が 30 個のガードを必要としたのはこれが原因で、
 * しかもそのガード（`isSingleLineText`）はルックアップを通してしまう
 * unsound なものだった。
 *
 * ## 通常プロパティを持たない
 *
 * 2026-09-10 実測。`maxLength` / `unique` / `defaultValue` / `expression` は
 * 付いてこない。だから「各型に optional な `lookup` を足す」形は採れない
 * （型が「ある」と言うのに実行時は `undefined` になる）。
 */
export type LookupSingleLineTextProperty = {
	type: "SINGLE_LINE_TEXT";
	code: string;
	label: string;
	noLabel: boolean;
	required: boolean;
	lookup: LookupConfig;
};

export type LookupNumberProperty = {
	type: "NUMBER";
	code: string;
	label: string;
	noLabel: boolean;
	required: boolean;
	lookup: LookupConfig;
};

/**
 * `Form.fields` の要素。**値を持つフィールドすべて。**
 *
 * `SUBTABLE` と `GROUP` は入らない（`Form.tables` / `Form.groups` に分ける）。
 *
 * ## `placed` は種別で決まる（`fixtures/layout-behavior.md`）
 *
 * | | `placed` |
 * |---|---|
 * | 通常のフィールド・ルックアップ・`REFERENCE_TABLE` | 必ず `true`。レイアウトから省くと `updateFormLayout` が拒否する |
 * | 組み込みフィールド 5 種 | どちらもある。フォームから外せる |
 * | `CATEGORY` / `STATUS` / `STATUS_ASSIGNEE` | 必ず `false`。アプリ設定でありレイアウトに現れない |
 */
export namespace Field {
	// --- サブテーブルに入れられる 17 種。所属は 3 択 ---

	export type SingleLineText = Property.SingleLineText & {
		placed: true;
		parent: FieldParent;
	};
	export type Number = Property.Number & {
		placed: true;
		parent: FieldParent;
	};
	export type Calc = Property.Calc & {
		placed: true;
		parent: FieldParent;
	};
	export type MultiLineText = Property.MultiLineText & {
		placed: true;
		parent: FieldParent;
	};
	export type RichText = Property.RichText & {
		placed: true;
		parent: FieldParent;
	};
	export type Link = Property.Link & {
		placed: true;
		parent: FieldParent;
	};
	export type CheckBox = Property.CheckBox & {
		placed: true;
		parent: FieldParent;
	};
	export type RadioButton = Property.RadioButton & {
		placed: true;
		parent: FieldParent;
	};
	export type Dropdown = Property.Dropdown & {
		placed: true;
		parent: FieldParent;
	};
	export type MultiSelect = Property.MultiSelect & {
		placed: true;
		parent: FieldParent;
	};
	export type File = Property.File & {
		placed: true;
		parent: FieldParent;
	};
	export type Date = Property.Date & {
		placed: true;
		parent: FieldParent;
	};
	export type Time = Property.Time & {
		placed: true;
		parent: FieldParent;
	};
	export type DateTime = Property.DateTime & {
		placed: true;
		parent: FieldParent;
	};
	export type UserSelect = Property.UserSelect & {
		placed: true;
		parent: FieldParent;
	};
	export type OrganizationSelect = Property.OrganizationSelect & {
		placed: true;
		parent: FieldParent;
	};
	export type GroupSelect = Property.GroupSelect & {
		placed: true;
		parent: FieldParent;
	};

	/** ルックアップのキーフィールド。種別ごとに分ける */
	export type LookupSingleLineText = LookupSingleLineTextProperty & {
		placed: true;
		parent: FieldParent;
	};
	export type LookupNumber = LookupNumberProperty & {
		placed: true;
		parent: FieldParent;
	};

	// --- テーブル内になり得ないもの ---

	export type ReferenceTable = Property.ReferenceTable & {
		placed: true;
		parent: ElementParent;
	};

	export type RecordNumber = Property.RecordNumber & BuiltinPlacement;
	export type Creator = Property.Creator & BuiltinPlacement;
	export type CreatedTime = Property.CreatedTime & BuiltinPlacement;
	export type Modifier = Property.Modifier & BuiltinPlacement;
	export type UpdatedTime = Property.UpdatedTime & BuiltinPlacement;

	// --- レイアウトに現れないもの ---

	export type Category = Property.Category & { placed: false; parent: null };
	export type Status = Property.Status & { placed: false; parent: null };
	export type StatusAssignee = Property.StatusAssignee & {
		placed: false;
		parent: null;
	};

	/** サブテーブルの中に置ける種別 */
	export type InSubtable =
		| SingleLineText
		| Number
		| Calc
		| MultiLineText
		| RichText
		| Link
		| CheckBox
		| RadioButton
		| Dropdown
		| MultiSelect
		| File
		| Date
		| Time
		| DateTime
		| UserSelect
		| OrganizationSelect
		| GroupSelect
		| LookupSingleLineText
		| LookupNumber;

	export type OneOf =
		| InSubtable
		| ReferenceTable
		| RecordNumber
		| Creator
		| CreatedTime
		| Modifier
		| UpdatedTime
		| Category
		| Status
		| StatusAssignee;
}

/**
 * `Form.elements` の要素。フィールドではないレイアウト要素。
 *
 * 3 種すべてが `elementId` を持つ（`LABEL` / `HR` は 2026-09-10 実測。
 * 公式の型は宣言していない）。名前を付けていなければ空文字列。
 */
export namespace Element {
	export type Spacer = Layout.Element.Spacer & { parent: ElementParent };
	export type Label = Layout.Element.Label & { parent: ElementParent };
	export type HR = Layout.Element.HR & { parent: ElementParent };

	export type OneOf = Spacer | Label | HR;
}

/**
 * `Form.tables` の要素。
 *
 * **中のフィールドを持たない。** 消費側 6 本のうち 1 つも見ていなかった。
 * 持たせると同じフィールドが 2 箇所に現れ、片方だけ加工されたときに壊れる。
 * テーブル内のフィールドは `fields.filter((f) => f.parent?.code === code)` で取れる。
 *
 * **所属を持たない。** サブテーブルはトップレベルにしか置けない
 * （グループの中身は `ROW` だけ）。
 */
export type Table = {
	type: "SUBTABLE";
	code: string;
	label: string;
	noLabel: boolean;
};

/**
 * `Form.groups` の要素。
 *
 * `Table` と同じく中のフィールドと所属を持たない
 * （グループは入れ子にできない）。
 */
export type Group = {
	type: "GROUP";
	code: string;
	label: string;
	noLabel: boolean;
	openGroup: boolean;
};

/**
 * `toForm` が返すもの。
 *
 * | | |
 * |---|---|
 * | `fields` | 値を持つフィールドすべて。所属と `placed` あり |
 * | `tables` | サブテーブル。中のフィールドは持たない |
 * | `groups` | グループ。同上 |
 * | `elements` | `SPACER` / `LABEL` / `HR`。所属あり |
 *
 * ## 順序
 *
 * `fields` は**置かれているものがレイアウト順**（左上が先、右下が後）で先に並び、
 * 置かれていないものが `properties` のキー順（`getFormFields` が返した順序）で続く。
 * `tables` / `groups` / `elements` はレイアウト順。
 *
 * ## `tables` / `groups` は `placed` を持たない
 *
 * 必ず置かれている。レイアウトから省くと `updateFormLayout` が拒否する
 * （`fixtures/layout-behavior.md`）。
 */
export type Form = {
	fields: Field.OneOf[];
	tables: Table[];
	groups: Group[];
	elements: Element.OneOf[];
};
