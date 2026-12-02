export { TIMEZONE, formatVietnamDateTime, ROLE_HOME_PATH, getAccessToken, setAccessToken, USE_MOCK } from "./client";
export { authApi } from "./authApi";
export { userApi } from "./userApi";
export { patientApi } from "./patientApi";
export { patientDashboardApi } from "./patientDashboardApi";
export { doctorCareApi } from "./doctorCareApi";
export { patientRecordApi } from "./patientRecordApi";
import { TIMEZONE } from "./client";
import { authApi } from "./authApi";
import { userApi } from "./userApi";
import { patientApi } from "./patientApi";
import { patientDashboardApi } from "./patientDashboardApi";
import { doctorCareApi } from "./doctorCareApi";
import { patientRecordApi } from "./patientRecordApi";

export const api = {
  ...authApi,
  ...userApi,
  ...patientApi,
  ...patientDashboardApi,
  ...doctorCareApi,
  ...patientRecordApi,
  async getHealth() {
    return {
      status: "OK",
      timezone: TIMEZONE,
      checked_at: new Date().toISOString(),
    };
  },
};
