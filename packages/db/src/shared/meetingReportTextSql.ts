type Params = {
  readonly row: string;
};

export const meetingReportTextSql = ({
  row,
}: Params): string => `CASE WHEN json_array_length(${row}.sections) > 0 THEN '' ELSE ${row}.summary || char(10) END
    || IFNULL((
      SELECT group_concat(atom, char(10))
      FROM json_tree(CASE WHEN json_array_length(${row}.sections) > 0 THEN ${row}.sections
        ELSE json_array(json(${row}.decisions_json), json(${row}.actions_json)) END)
      WHERE type = 'text' AND key NOT IN ('kind', 'level')
    ), '')`;
