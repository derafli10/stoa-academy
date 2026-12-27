export type ScoredResponse = Readonly<{
  outcomeKey: string;
  status: "answered" | "omitted" | "invalid" | "not_scorable";
  awardedPoints: number;
  maxPoints: number;
}>;

export type OutcomeSummary = Readonly<{
  outcomeKey: string;
  /** NR means not assessed. It is neither a pass nor a fail. */
  status: "assessed" | "NR";
  awardedPoints: number | null;
  maxPoints: number | null;
  omitted: number;
  invalid: number;
  notScorable: number;
}>;

/** Reports each outcome on its own. There is no combined score or IELTS band. */
export function summariseOutcomes(
  outcomeKeys: readonly string[],
  responses: readonly ScoredResponse[],
): OutcomeSummary[] {
  const unexpected = responses.find((response) => !outcomeKeys.includes(response.outcomeKey));
  if (unexpected) {
    throw new Error(`Response for an outcome outside this assessment: ${unexpected.outcomeKey}`);
  }

  return outcomeKeys.map((outcomeKey) => {
    const own = responses.filter((response) => response.outcomeKey === outcomeKey);
    const count = (status: ScoredResponse["status"]) =>
      own.filter((response) => response.status === status).length;
    const counted = own.filter(
      (response) => response.status === "answered" || response.status === "omitted",
    );
    const assessed = count("answered") > 0;

    return {
      outcomeKey,
      status: assessed ? "assessed" : "NR",
      awardedPoints: assessed ? sum(counted.map((response) => response.awardedPoints)) : null,
      maxPoints: assessed ? sum(counted.map((response) => response.maxPoints)) : null,
      omitted: count("omitted"),
      invalid: count("invalid"),
      notScorable: count("not_scorable"),
    };
  });
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
