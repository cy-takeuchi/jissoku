# kisekae

kintone のフォーム定義（`getFormFields` / `getFormLayout`）を、
プラグインから扱いやすい形に整えて返す。

実行時依存を持たない。 `@kintone/rest-api-client` を入れていなくても使える。

## 何をするのか

2 つの API の結果を突き合わせて、1 つの構造にする。

```ts
import { KintoneRestAPIClient } from "@kintone/rest-api-client";
import { toForm, guard } from "kisekae";

const client = new KintoneRestAPIClient();
const app = 1;
const preview = false;
const [fields, layout] = await Promise.all([
  client.app.getFormFields({ app, lang: "user", preview }),
  client.app.getFormLayout({ app, preview }),
]);

const form = toForm(fields.properties, layout.layout);
```

返るのは 4 つ。

| | 中身 |
|---|---|
| `fields` | 値を持つフィールドすべて。所属と `placed` あり |
| `tables` | サブテーブル。中のフィールドは持たない |
| `groups` | グループ。同上 |
| `elements` | `SPACER` / `LABEL` / `HR`。レイアウト順。所属あり |

`fields` は、フォームに置かれているものがレイアウト順（左上が先、右下が後）で先に並び、
置かれていないものが後に続く。

## フォームに置かれていないフィールドも `fields` に入る

ステータス・作業者・カテゴリーと、フォームから外した組み込みフィールド
（作成者など）は、値を持つがフォームに置かれていない。`placed` で見分ける。

| | `placed` |
|---|---|
| 通常のフィールド・ルックアップ・関連レコード一覧 | 必ず `true` |
| 組み込みフィールド 5 種 | フォームから外すと `false` |
| `CATEGORY` / `STATUS` / `STATUS_ASSIGNEE` | 必ず `false` |

**画面上の要素を相手にする処理は、先に `guard.isPlaced` で絞る。**
置かれていないフィールドに `setFieldShown` を呼ぶと失敗する。

```ts
for (const f of form.fields.filter(guard.isPlaced)) {
  kintone.app.record.setFieldShown(f.code, false);
}
```

## 所属は必須で、親のラベルを持つ

```ts
// f.parent は必ずある（null か、テーブルかグループ）
form.fields.map((f) => f.parent?.label ?? "（トップレベル）");
```

**`parent === null` だけでは「トップレベルに置かれている」と言えない。**
置かれていないフィールドも `parent` は `null`。
トップレベルのものは `guard.isTopLevel` で絞る。

所属で絞るときだけガードを使う。

```ts
const inTable = form.fields.filter(guard.isInSubtable);
inTable[0].parent.code;   // string。`!` は要らない
```

## 種別で絞るのにガードは要らない

TypeScript 5.5 以降は型述語を推論する。

```ts
form.fields.filter((f) => f.type === "CHECK_BOX");
// → Field.CheckBox[]

form.fields.filter((f) => f.type === "RADIO_BUTTON" || f.type === "DROP_DOWN");
// → (Field.RadioButton | Field.Dropdown)[]
```

そのためにルックアップのキーフィールドを種別ごとに分けている。
公式の型は 1 つのメンバで `type: "NUMBER" | "SINGLE_LINE_TEXT"` と宣言していて、
判別子が 2 値のメンバが混ざるとユニオン全体の推論が死ぬ。

```ts
// 文字列 1 行で絞ると、通常とルックアップの 2 メンバになる
for (const f of form.fields.filter((x) => x.type === "SINGLE_LINE_TEXT")) {
  if ("lookup" in f) continue;   // ルックアップを除く
  f.maxLength;                   // ここで文字列固有のプロパティに触れる
}
```

ルックアップのキーフィールドは `maxLength` などを返さない（実測）。
だから「各型に optional な `lookup` を足す」形は採れない
（型が「ある」と言うのに実行時は `undefined` になる）。

## 型だけを使う

`@kintone/rest-api-client` を入れずにフォーム定義に型を付けられる。

```ts
import type { Properties, Layout, Field, Form } from "kisekae";
```

`Properties` / `Layout` が `getFormFields` / `getFormLayout` の戻り値の形、
`Field` / `Form` が整形後。

## なぜ実測なのか

型の根拠は実 kintone から採った `fixtures/form/definition.json`。
公式の型と全件突き合わせた結果、乖離が 1 件見つかっている。

`LABEL` と `HR` は `elementId` を返すが、`@kintone/rest-api-client` の型は
宣言していない。`updateFormLayout` に送っていないので kintone が付けている。

kisekae はそれを型に出す。乖離の内容は
[`src/types/raw.test-d.ts`](https://github.com/cy-takeuchi/jissoku/blob/main/packages/kisekae/src/types/raw.test-d.ts) が式で固定しているので、
公式が追いついたらそのテストが落ちる。

## もっと読む

- [開発する](https://github.com/cy-takeuchi/jissoku/blob/main/packages/kisekae/CONTRIBUTING.md) — 実測の手順、型を足すとき、公開する
- [設計判断の記録](https://github.com/cy-takeuchi/jissoku/blob/main/packages/kisekae/docs/DECISIONS.md) — 何を決めたか、何を捨てたか、なぜ捨てたか

## ライセンス

[MIT](LICENSE)
