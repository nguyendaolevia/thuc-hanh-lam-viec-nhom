export { TIMEZONE, formatVietnamDateTime, ROLE_HOME_PATH, getAccessToken, setAccessToken, USE_MOCK, SESSION_EVENT } from "./client";
export { authApi } from "./authApi";
export { userApi } from "./userApi";
export { patientApi } from "./patientApi";
export { patientDashboardApi } from "./patientDashboardApi";
export { doctorCareApi } from "./doctorCareApi";
export { patientRecordApi } from "./patientRecordApi";
export { patientCarePlanApi } from "./patientCarePlanApi";
export { notificationApi } from "./notificationApi";
export * from "./appointmentApi";
import { TIMEZONE } from "./client";
import { authApi } from "./authApi";
import { userApi } from "./userApi";
import { patientApi } from "./patientApi";
import { patientDashboardApi } from "./patientDashboardApi";
import { doctorCareApi } from "./doctorCareApi";
import { patientRecordApi } from "./patientRecordApi";
import { patientCarePlanApi } from "./patientCarePlanApi";
import { notificationApi } from "./notificationApi";

export const api = {
  ...authApi,
  ...userApi,
  ...patientApi,
  ...patientDashboardApi,
  ...doctorCareApi,
  ...patientRecordApi,
  ...patientCarePlanApi,
  ...notificationApi,
  async getHealth() {
    return {
      status: "OK",
      timezone: TIMEZONE,
      checked_at: new Date().toISOString(),
    };
  },
};
