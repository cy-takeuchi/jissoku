import { describe, expect, test } from "vitest";
import { loadSamples } from "../../test/fixtures.js";
import type { Probed } from "../probe/serialize.js";

/**
 * イベントの外枠（envelope）について、型の主張を実測と突き合わせる。
 *
 * `event.test-d.ts` は「型がこう主張している」ことしか見ない。
 * その主張が実測と合っているかは、こちらで見る。
 */

const samples = loadSamples();

type ObjectNode = Extract<Probed, { k: "object" }>;

const envelopesOf = (matches: (event: string) => boolean): ObjectNode[] =>
	samples
		.filter((sample) => matches(sample.event))
		.flatMap((sample) =>
			sample.envelope?.k === "object" ? [sample.envelope] : [],
		);

const kindOf = (node: Probed | undefined): string | undefined => node?.k;

describe("削除の成功", () => {
	const envelopes = envelopesOf((event) =>
		event.endsWith(".delete.submit.success"),
	);

	test("PC 詳細 / モバイル詳細 / PC 一覧の 3 経路が採れている", () => {
		expect(envelopes).toHaveLength(3);
	});

	test("キーは type / appId / recordId だけ。record は無い", () => {
		for (const envelope of envelopes) {
			expect([...envelope.keys].sort()).toEqual(["appId", "recordId", "type"]);
		}
	});

	test("appId は number、recordId は string", () => {
		for (const envelope of envelopes) {
			expect(kindOf(envelope.props.appId)).toBe("number");
			expect(kindOf(envelope.props.recordId)).toBe("string");
		}
	});
});

describe("changes.type", () => {
	const changesOf = (envelope: ObjectNode): ObjectNode | undefined => {
		const changes = envelope.props.changes;
		return changes?.k === "object" ? changes : undefined;
	};
	const typeOf = (changes: ObjectNode): string | undefined => {
		const type = changes.props.type;
		return type?.k === "string" ? type.v : undefined;
	};

	// 検証アプリのテーブルのコードは `subtable`（tools/fixture-app/fields.ts）
	const isTableChange = (event: string): boolean =>
		event.endsWith(".change.subtable");

	test("テーブルの change はすべて type を持ち、値は 3 種のどれか", () => {
		const types = envelopesOf(isTableChange).map((envelope) => {
			const changes = changesOf(envelope);
			return changes === undefined ? undefined : typeOf(changes);
		});
		expect(types.length).toBeGreaterThan(0);
		expect([...new Set(types)].sort()).toEqual([
			"API_UPDATE_TABLE",
			"UI_ADD_ROW",
			"UI_DELETE_ROW",
		]);
	});

	test("テーブル以外の change は type のキーを持たない", () => {
		const offenders = samples
			.filter(
				(sample) =>
					sample.event.includes(".change.") && !isTableChange(sample.event),
			)
			.filter((sample) => {
				if (sample.envelope?.k !== "object") return false;
				return changesOf(sample.envelope)?.keys.includes("type") === true;
			})
			.map((sample) => sample.event);
		expect(offenders).toEqual([]);
	});

	test("row が入るのは UI での行の追加だけ。削除と set() では null", () => {
		const rowKinds = new Map<string, Set<string>>();
		for (const envelope of envelopesOf(isTableChange)) {
			const changes = changesOf(envelope);
			if (changes === undefined) continue;
			const type = typeOf(changes) ?? "(なし)";
			const kinds = rowKinds.get(type) ?? new Set<string>();
			kinds.add(changes.props.row?.k === "null" ? "null" : "行");
			rowKinds.set(type, kinds);
		}
		expect(
			Object.fromEntries([...rowKinds].map(([k, v]) => [k, [...v]])),
		).toEqual({
			API_UPDATE_TABLE: ["null"],
			UI_ADD_ROW: ["行"],
			UI_DELETE_ROW: ["null"],
		});
	});
});
