# `updateFormLayout` でレイアウトから省けるもの

`pnpm run probe:layout` が生成する。手で編集しない。

実測 2026-12-03。動作テスト環境（`preview: true`）で、
要素を 1 つ省いたレイアウトを `updateFormLayout` に送った結果。
「あと」は受け入れられた直後に `getFormLayout` / `getFormFields` を読み直したもの。

| ケース | 省いたもの | 結果 | あとの layout | あとの properties |
|---|---|---|---|---|
| `レコード番号` | 行の `RECORD_NUMBER` を省く | 受け入れ | 無い | ある |
| `作成者` | 行の `CREATOR` を省く | 受け入れ | 無い | ある |
| `作成日時` | 行の `CREATED_TIME` を省く | 受け入れ | 無い | ある |
| `更新者` | 行の `MODIFIER` を省く | 受け入れ | 無い | ある |
| `更新日時` | 行の `UPDATED_TIME` を省く | 受け入れ | 無い | ある |
| `singleLineText` | 行の `SINGLE_LINE_TEXT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: singleLineText）のレイアウトを指定していません。 | — | — |
| `multiLineText` | 行の `MULTI_LINE_TEXT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: multiLineText）のレイアウトを指定していません。 | — | — |
| `richText` | 行の `RICH_TEXT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: richText）のレイアウトを指定していません。 | — | — |
| `number` | 行の `NUMBER` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: number）のレイアウトを指定していません。 | — | — |
| `calc` | 行の `CALC` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: calc）のレイアウトを指定していません。 | — | — |
| `checkBox` | 行の `CHECK_BOX` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: checkBox）のレイアウトを指定していません。 | — | — |
| `radioButton` | 行の `RADIO_BUTTON` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: radioButton）のレイアウトを指定していません。 | — | — |
| `dropDown` | 行の `DROP_DOWN` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: dropDown）のレイアウトを指定していません。 | — | — |
| `multiSelect` | 行の `MULTI_SELECT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: multiSelect）のレイアウトを指定していません。 | — | — |
| `date` | 行の `DATE` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: date）のレイアウトを指定していません。 | — | — |
| `time` | 行の `TIME` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: time）のレイアウトを指定していません。 | — | — |
| `dateTime` | 行の `DATETIME` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: dateTime）のレイアウトを指定していません。 | — | — |
| `link` | 行の `LINK` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: link）のレイアウトを指定していません。 | — | — |
| `file` | 行の `FILE` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: file）のレイアウトを指定していません。 | — | — |
| `userSelect` | 行の `USER_SELECT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: userSelect）のレイアウトを指定していません。 | — | — |
| `organizationSelect` | 行の `ORGANIZATION_SELECT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: organizationSelect）のレイアウトを指定していません。 | — | — |
| `groupSelect` | 行の `GROUP_SELECT` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: groupSelect）のレイアウトを指定していません。 | — | — |
| `lookupKey` | 行の `SINGLE_LINE_TEXT（ルックアップ）` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: lookupKey）のレイアウトを指定していません。 | — | — |
| `referenceTable` | 行の `REFERENCE_TABLE` を省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: referenceTable）のレイアウトを指定していません。 | — | — |
| `subtable` | サブテーブルを丸ごと省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: t_dateTime,t_dropDown,t_date,t_checkBox,t_organizationSelect,t_calc,t_time,t_richText,t_number,subtable,t_groupSelect,t_radioButton,t_multiLineText,t_singleLineText,t_link,t_file,t_multiSelect,t_userSelect）のレイアウトを指定していません。 | — | — |
| `subtable-field` | サブテーブルの中のフィールドを 1 つ省く | 拒否: [400] [CB_VA01] 入力内容が正しくありません。 | — | — |
| `group` | グループを丸ごと省く | 拒否: [400] [GAIA_FN11] フォームの更新に失敗しました。一部のフィールド（code: inGroupText,group）のレイアウトを指定していません。 | — | — |
