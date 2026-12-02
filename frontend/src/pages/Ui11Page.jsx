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

export function Ui11Page() {
  return <EmptyScreen title="Tiếp nhận yêu cầu hỗ trợ" />;
}

