// Developer playtest tools (memo/feedback box, T voice memo, Lab editing tools)
// are for local development only. Production builds (the deployed game) leave them out.
export const FEEDBACK_ENABLED = process.env.NODE_ENV !== 'production';
