const tools = [
  {
    functionDeclarations: [

      {
        name: 'query_revenue',
        description: `Get total revenue and invoice counts for a time period.
Use when the user asks about: revenue, income, sales, money received, turnover, invoices.
Returns total amount, invoice count grouped by status.
Use status "paid" for actual received revenue. Use "all" to include unpaid.
Always include start_date and end_date.`,
        parameters: {
          type: 'OBJECT',
          properties: {
            start_date: {
              type: 'STRING',
              description: 'Start date in YYYY-MM-DD format',
            },
            end_date: {
              type: 'STRING',
              description: 'End date in YYYY-MM-DD format',
            },
            status: {
              type: 'STRING',
              enum: ['paid', 'approved', 'void', 'draft', 'all'],
              description: 'Filter by invoice status. Use "paid" for received revenue.',
            },
            group_by: {
              type: 'STRING',
              enum: ['status', 'contact_name', 'month', 'none'],
              description: 'How to group results.',
            },
          },
          required: ['start_date', 'end_date'],
        },
      },

      {
        name: 'query_employees',
        description: `Get employee headcount and workforce data.
Use when the user asks about: staff, employees, headcount, team size,
departments, workforce, hiring, contractors.
Returns employee records grouped as requested.`,
        parameters: {
          type: 'OBJECT',
          properties: {
            status: {
              type: 'STRING',
              enum: ['active', 'inactive', 'all'],
              description: 'Employment status filter. Default to "active".',
            },
            group_by: {
              type: 'STRING',
              enum: ['department', 'employment_type', 'status', 'none'],
              description: 'How to group the results.',
            },
            department: {
              type: 'STRING',
              description: 'Filter by specific department name (optional).',
            },
          },
          required: [],
        },
      },

      {
        name: 'query_marketing',
        description: `Get marketing performance metrics.
Use when the user asks about: marketing, ads, spend, clicks, impressions,
conversions, cost per click, ROI, Google Ads, campaigns.
Returns spend, clicks, impressions, conversions by channel.`,
        parameters: {
          type: 'OBJECT',
          properties: {
            start_date: {
              type: 'STRING',
              description: 'Start date in YYYY-MM-DD format',
            },
            end_date: {
              type: 'STRING',
              description: 'End date in YYYY-MM-DD format',
            },
            channel: {
              type: 'STRING',
              enum: ['search', 'display', 'all'],
              description: 'Marketing channel to filter by.',
            },
            group_by: {
              type: 'STRING',
              enum: ['channel', 'month', 'none'],
              description: 'How to group results.',
            },
          },
          required: ['start_date', 'end_date'],
        },
      },

      {
        name: 'query_sql',
        description: `Run a custom SQL SELECT query for complex questions
that the other tools cannot answer. Use this for multi-table joins,
custom calculations, or anything not covered by the specific tools above.
ONLY SELECT statements. Always filter by org_id.`,
        parameters: {
          type: 'OBJECT',
          properties: {
            sql: {
              type: 'STRING',
              description: 'A valid PostgreSQL SELECT query. Must include org_id filter.',
            },
            explanation: {
              type: 'STRING',
              description: 'Plain English — what does this query compute?',
            },
          },
          required: ['sql', 'explanation'],
        },
      },

    ],
  },
];

export { tools };