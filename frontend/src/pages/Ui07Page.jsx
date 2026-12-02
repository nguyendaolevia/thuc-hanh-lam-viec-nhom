import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, patientApi, userApi, api, ROLE_HOME_PATH } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";
function EmptyScreen({ title }) {
  return (
    <section>
      <h1>{title}</h1>
    </section>
  );
}

export const Ui07Page = () => <EmptyScreen title="UI-07 Thông báo trong hệ thống" />;

