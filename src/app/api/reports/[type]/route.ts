import { NextResponse } from "next/server";
import { z } from "zod";
import { readQuery, route } from "@/lib/http/route";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import {
  REPORT_TYPES,
  runReport,
  tableToCsv,
  type ReportType,
} from "@/modules/reports/service";

const querySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  productId: z.string().optional(),
  branchId: z.string().optional(),
  format: z.enum(["json", "csv"]).default("json"),
  table: z.string().optional(),
});

/** Reports that expose margin or cost data need the financial permission. */
const FINANCIAL_REPORTS: ReportType[] = ["profit"];

type Params = { type: string };

export const GET = route<Params>(
  { permission: "report.view" },
  async ({ params, searchParams, can }) => {
    if (!REPORT_TYPES.includes(params.type as ReportType)) {
      throw new NotFoundError("Unknown report.");
    }
    const type = params.type as ReportType;

    if (FINANCIAL_REPORTS.includes(type) && !can("report.financial")) {
      throw new ForbiddenError("You cannot view financial reports.");
    }

    const query = readQuery(searchParams, querySchema);

    const to = query.to ? new Date(query.to) : new Date();
    const from = query.from
      ? new Date(query.from)
      : new Date(to.getFullYear(), to.getMonth(), 1);

    const report = await runReport(
      type,
      { from, to },
      { productId: query.productId, branchId: query.branchId },
    );

    // Users without financial rights still get volumes, never money columns.
    const redacted = can("report.financial")
      ? report
      : {
          ...report,
          summary: report.summary.map((entry) =>
            entry.format === "money" ? { ...entry, value: "0" } : entry,
          ),
          series: report.series?.map((point) => ({ ...point, revenue: 0 })),
          tables: report.tables.map((table) => ({
            ...table,
            table: {
              ...table.table,
              rows: table.table.rows.map((row) => {
                const next = { ...row };
                for (const column of table.table.columns) {
                  if (column.format === "money") next[column.key] = "0";
                }
                return next;
              }),
            },
          })),
        };

    if (query.format === "csv") {
      if (!can("report.export")) {
        throw new ForbiddenError("You cannot export reports.");
      }
      const table =
        redacted.tables.find((entry) => entry.id === query.table) ?? redacted.tables[0];
      if (!table) throw new NotFoundError("This report has no exportable table.");

      return new NextResponse(tableToCsv(table.table), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="${type}-${table.id}-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    return redacted;
  },
);
