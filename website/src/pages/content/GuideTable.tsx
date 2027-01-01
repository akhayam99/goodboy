import type { GuideTable as GuideTableData } from './Guide';

type Props = {
  readonly table: GuideTableData;
  readonly labelledBy: string;
};

export const GuideTable = ({ table, labelledBy }: Props) => (
  <div className="guideTable">
    <table aria-labelledby={labelledBy}>
      <thead>
        <tr>
          <td />
          {table.columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {table.columns.map((column, index) => (
              <td key={column} data-label={column}>
                {row.cells[index]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
