import { writeAppLog } from "../services/appLogService.js";

export function apiRequestLogger(request, response, next) {
  const startedAt = Date.now();
  let responseError;
  const sendJson = response.json.bind(response);
  response.json = (body) => {
    if (body && typeof body === "object" && body.error) {
      responseError = {
        error: String(body.error),
        ...(body.code ? { code: String(body.code) } : {}),
        ...(body.details !== undefined ? { details: body.details } : {}),
      };
    }
    return sendJson(body);
  };
  response.on("finish", () => {
    const statusCode = response.statusCode;
    writeAppLog(statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info", "api.request", {
      requestId: request.requestId,
      userId: request.dailyUserId,
      method: request.method,
      path: request.path,
      statusCode,
      durationMs: Date.now() - startedAt,
      query: request.query,
      ipAddress: request.ip,
      userAgent: request.get("user-agent"),
      ...(responseError || {}),
    });
  });
  next();
}
