const state = {
  overview: null,
  selectedTripId: null,
  tripDetail: null,
  activeSubtab: "overview",
  presets: [],
};

const fmtMoney = (amt, cur = "INR") => {
  const n = Number(amt || 0);
  return `${cur} ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function showToast(msg, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = `toast ${isError ? "error" : ""}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), 3600);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadOverview() {
  state.overview = await api("/api/overview");
  renderKpis();
  renderTripList();
  populateNewTripCreators();
  if (!state.selectedTripId && state.overview.trips.length > 0) {
    await selectTrip(state.overview.trips[0].trip_id);
  } else if (state.selectedTripId) {
    await selectTrip(state.selectedTripId);
  }
}

function renderKpis() {
  const s = state.overview.stats;
  document.getElementById("kpiBar").innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Registered Friends</div><div class="kpi-value">${s.total_users}</div></div>
    <div class="kpi-card"><div class="kpi-label">Trips Planned / Completed</div><div class="kpi-value">${s.total_trips}</div></div>
    <div class="kpi-card"><div class="kpi-label">Destinations Catalog</div><div class="kpi-value">${s.total_destinations}</div></div>
    <div class="kpi-card"><div class="kpi-label">Total Expenses Tracked</div><div class="kpi-value">${fmtMoney(s.total_spend_tracked)}</div></div>
    <div class="kpi-card"><div class="kpi-label">Pending Settlement Transfers</div><div class="kpi-value">${s.pending_payments_count}</div></div>
  `;
}

function populateNewTripCreators() {
  const sel = document.getElementById("newTripCreator");
  sel.innerHTML = state.overview.users
    .map((u) => `<option value="${u.user_id}">Organizer: ${esc(u.full_name)}</option>`)
    .join("");
}

function renderTripList() {
  const list = document.getElementById("tripList");
  list.innerHTML = state.overview.trips
    .map(
      (t) => `
      <div class="trip-card ${t.trip_id === state.selectedTripId ? "active" : ""}" data-trip-id="${t.trip_id}">
        <div class="trip-card-title">${esc(t.title)}</div>
        <div class="trip-card-meta">
          <span>${esc(t.start_date)} → ${esc(t.end_date)}</span>
          <span class="badge badge-${esc(t.status)}">${esc(t.status)}</span>
        </div>
        <div class="trip-card-meta" style="margin-top:6px;">
          <span>${t.accepted_members} members · ${t.destination_count} stops</span>
          <strong>${fmtMoney(t.total_expenditure, t.currency)}</strong>
        </div>
      </div>`
    )
    .join("");

  list.querySelectorAll(".trip-card").forEach((el) => {
    el.addEventListener("click", () => selectTrip(Number(el.dataset.tripId)));
  });
}

async function selectTrip(tripId) {
  state.selectedTripId = tripId;
  renderTripList();
  state.tripDetail = await api(`/api/trips/${tripId}`);
  renderTripDetail();
}

function renderTripDetail() {
  const d = state.tripDetail;
  const t = d.trip;
  const pane = document.getElementById("tripDetailPane");
  const route = d.destinations.map((x) => esc(x.name)).join(" → ") || "No destinations yet";

  pane.innerHTML = `
    <div class="panel-header">
      <div>
        <h2>${esc(t.title)}</h2>
        <div style="font-size:13px; color:var(--muted); margin-top:3px;">
          ${esc(t.start_date)} to ${esc(t.end_date)} (${t.duration_days} days) · Route: <strong>${route}</strong>
        </div>
      </div>
      <div style="text-align:right;">
        <span class="badge badge-${esc(t.status)}">${esc(t.status)}</span>
        <div style="font-size:18px; font-weight:700; margin-top:4px;">${fmtMoney(t.total_expenditure, t.currency)}</div>
        <div style="font-size:11px; color:var(--muted);">Avg / member: ${fmtMoney(t.avg_spend_per_member, t.currency)}</div>
      </div>
    </div>

    <div class="subtabs">
      <button class="subtab-btn ${state.activeSubtab === "overview" ? "active" : ""}" data-subtab="overview">Route &amp; Schedule</button>
      <button class="subtab-btn ${state.activeSubtab === "members" ? "active" : ""}" data-subtab="members">Members &amp; Invites (${d.members.length})</button>
      <button class="subtab-btn ${state.activeSubtab === "bookings" ? "active" : ""}" data-subtab="bookings">Hotels &amp; Transport</button>
      <button class="subtab-btn ${state.activeSubtab === "expenses" ? "active" : ""}" data-subtab="expenses">Expenses &amp; Splits (${d.expenses.length})</button>
      <button class="subtab-btn ${state.activeSubtab === "balances" ? "active" : ""}" data-subtab="balances">Balances &amp; Payments</button>
      <button class="subtab-btn ${state.activeSubtab === "reviews" ? "active" : ""}" data-subtab="reviews">Reviews (${d.reviews.length})</button>
    </div>

    <div id="subtabBody"></div>
  `;

  pane.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeSubtab = btn.dataset.subtab;
      renderTripDetail();
    });
  });

  renderSubtabBody();
}

function renderSubtabBody() {
  const d = state.tripDetail;
  const t = d.trip;
  const body = document.getElementById("subtabBody");

  if (state.activeSubtab === "overview") {
    body.innerHTML = `
      <div class="section-box">
        <h4>Multi-Destination Stops</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Stop</th><th>Destination</th><th>Region &amp; Country</th><th>Arrival</th><th>Departure</th><th>Notes</th></tr></thead>
            <tbody>
              ${d.destinations.length
                ? d.destinations
                    .map(
                      (x) => `<tr>
                    <td>#${x.stop_order}</td>
                    <td><strong>${esc(x.name)}</strong></td>
                    <td>${esc(x.region_state)}, ${esc(x.country)}</td>
                    <td>${esc(x.arrival_date)}</td>
                    <td>${esc(x.departure_date)}</td>
                    <td>${esc(x.notes)}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="6">No destination stops added yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section-box">
        <h4>Unified Chronological Schedule (<code>vw_trip_itinerary_schedule</code>)</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Time</th><th>Type</th><th>Title</th><th>Location</th><th>Status</th><th>Est./Cost</th></tr></thead>
            <tbody>
              ${d.schedule.length
                ? d.schedule
                    .map(
                      (s) => `<tr>
                    <td>${esc(s.event_date)}</td>
                    <td>${esc(s.event_time)}</td>
                    <td><span class="badge badge-neutral">${esc(s.event_type)}</span></td>
                    <td><strong>${esc(s.event_title)}</strong></td>
                    <td>${esc(s.location)}</td>
                    <td><span class="badge badge-${esc(s.event_status)}">${esc(s.event_status)}</span></td>
                    <td>${fmtMoney(s.cost, t.currency)}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="7">No itinerary events scheduled yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  if (state.activeSubtab === "members") {
    const existingIds = new Set(d.members.map((m) => m.user_id));
    const available = state.overview.users.filter((u) => !existingIds.has(u.user_id));
    const accepted = d.members.filter((m) => m.invitation_status === "accepted");

    body.innerHTML = `
      <div class="section-box">
        <h4>Invite Friend to Trip</h4>
        ${
          available.length && accepted.length
            ? `<form id="inviteForm" class="row-3">
                <select id="inviteUserId">${available.map((u) => `<option value="${u.user_id}">${esc(u.full_name)} (${esc(u.home_city)})</option>`).join("")}</select>
                <select id="inviteById">${accepted.map((m) => `<option value="${m.user_id}">Invited by: ${esc(m.full_name)}</option>`).join("")}</select>
                <button type="submit" class="btn-primary btn-sm">Send Invitation</button>
              </form>`
            : `<p style="font-size:13px;color:var(--muted);margin:0;">All registered friends are already on this trip roster.</p>`
        }
      </div>

      <div class="section-box">
        <h4>Trip Roster &amp; Invitation Status</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Friend</th><th>Home City</th><th>Role</th><th>Status</th><th>Invited By</th><th>Action</th></tr></thead>
            <tbody>
              ${d.members
                .map(
                  (m) => `<tr>
                <td><strong>${esc(m.full_name)}</strong><div style="font-size:11px;color:var(--muted);">@${esc(m.username)}</div></td>
                <td>${esc(m.home_city || "—")}</td>
                <td>${esc(m.role)}</td>
                <td><span class="badge badge-${esc(m.invitation_status)}">${esc(m.invitation_status)}</span></td>
                <td>${esc(m.invited_by_name || "—")}</td>
                <td>
                  ${
                    m.invitation_status === "invited"
                      ? `<button class="btn-outline btn-sm" onclick="respondInvite(${t.trip_id}, ${m.user_id}, 'accepted')">Accept</button>
                         <button class="btn-outline btn-sm" onclick="respondInvite(${t.trip_id}, ${m.user_id}, 'declined')">Decline</button>`
                      : `<span style="font-size:12px;color:var(--muted);">${esc(m.responded_at || "")}</span>`
                  }
                </td>
              </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const inviteForm = document.getElementById("inviteForm");
    if (inviteForm) {
      inviteForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api(`/api/trips/${t.trip_id}/members`, {
            method: "POST",
            body: JSON.stringify({
              user_id: Number(document.getElementById("inviteUserId").value),
              invited_by: Number(document.getElementById("inviteById").value),
            }),
          });
          showToast("Invitation sent!");
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
  }

  if (state.activeSubtab === "bookings") {
    body.innerHTML = `
      <div class="section-box">
        <h4>Hotels &amp; Accommodation Bookings</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Property</th><th>Type</th><th>Check-In</th><th>Check-Out</th><th>Ref</th><th>Status</th><th>Cost</th></tr></thead>
            <tbody>
              ${d.accommodations.length
                ? d.accommodations
                    .map(
                      (a) => `<tr>
                    <td><strong>${esc(a.property_name)}</strong><div style="font-size:11px;color:var(--muted);">${esc(a.address || "")}</div></td>
                    <td>${esc(a.property_type)}</td>
                    <td>${esc(a.check_in_date)}</td>
                    <td>${esc(a.check_out_date)}</td>
                    <td><code>${esc(a.booking_reference || "—")}</code></td>
                    <td><span class="badge badge-${esc(a.booking_status)}">${esc(a.booking_status)}</span></td>
                    <td>${fmtMoney(a.total_cost, t.currency)}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="7">No accommodation bookings yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section-box">
        <h4>Transportation &amp; Travel Bookings</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Mode</th><th>Carrier</th><th>Route</th><th>Departure</th><th>Arrival</th><th>Status</th><th>Cost</th></tr></thead>
            <tbody>
              ${d.transports.length
                ? d.transports
                    .map(
                      (tb) => `<tr>
                    <td><span class="badge badge-neutral">${esc(tb.mode)}</span></td>
                    <td><strong>${esc(tb.carrier_name)}</strong><div style="font-size:11px;color:var(--muted);">${esc(tb.seat_or_vehicle_info || "")}</div></td>
                    <td>${esc(tb.origin_location)} → ${esc(tb.destination_location)}</td>
                    <td>${esc(tb.departure_datetime)}</td>
                    <td>${esc(tb.arrival_datetime)}</td>
                    <td><span class="badge badge-${esc(tb.booking_status)}">${esc(tb.booking_status)}</span></td>
                    <td>${fmtMoney(tb.total_cost, t.currency)}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="7">No transport bookings yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  if (state.activeSubtab === "expenses") {
    const accepted = d.members.filter((m) => m.invitation_status === "accepted");
    body.innerHTML = `
      <div class="grid-2">
        <div class="section-box">
          <h4>Log New Shared Expense (Atomic Equal Split)</h4>
          <form id="expenseForm" class="inline-form" style="margin:0;">
            <input type="text" id="expTitle" placeholder="Expense title (e.g. Beach Shack Lunch)" required />
            <div class="row-2">
              <select id="expCategory">
                <option value="food">food</option>
                <option value="accommodation">accommodation</option>
                <option value="transport">transport</option>
                <option value="activities">activities</option>
                <option value="shopping">shopping</option>
                <option value="other">other</option>
              </select>
              <input type="number" id="expAmount" placeholder="Amount" min="1" step="0.01" required />
            </div>
            <div class="row-2">
              <select id="expPaidBy">${accepted.map((m) => `<option value="${m.user_id}">Paid by: ${esc(m.full_name)}</option>`).join("")}</select>
              <input type="date" id="expDate" value="${esc(t.start_date)}" required />
            </div>
            <div style="font-size:12px;color:var(--muted);font-weight:600;">Split equally among:</div>
            <div class="checkbox-list">
              ${accepted
                .map(
                  (m) => `<label class="checkbox-chip"><input type="checkbox" class="exp-split-cb" value="${m.user_id}" checked /> ${esc(m.full_name)}</label>`
                )
                .join("")}
            </div>
            <button type="submit" class="btn-primary btn-sm">Save Expense &amp; Splits</button>
          </form>
        </div>

        <div class="section-box">
          <h4>Category Breakdown (<code>vw_trip_category_expenditure</code>)</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Category</th><th>Count</th><th>Total</th><th>Share %</th></tr></thead>
              <tbody>
                ${d.categories.length
                  ? d.categories
                      .map(
                        (c) => `<tr>
                      <td><strong>${esc(c.category)}</strong></td>
                      <td>${c.expense_count}</td>
                      <td>${fmtMoney(c.category_total, t.currency)}</td>
                      <td>${c.percentage_of_trip}%</td>
                    </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="4">No expenses logged yet.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="section-box">
        <h4>Expense Ledger &amp; Individual Member Splits</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Paid By</th><th>Amount</th><th>Splits</th></tr></thead>
            <tbody>
              ${d.expenses.length
                ? d.expenses
                    .map(
                      (e) => `<tr>
                    <td>${esc(e.expense_date)}</td>
                    <td><strong>${esc(e.title)}</strong><div style="font-size:11px;color:var(--muted);">${esc(e.notes || "")}</div></td>
                    <td><span class="badge badge-neutral">${esc(e.category)}</span></td>
                    <td>${esc(e.paid_by_name)}</td>
                    <td><strong>${fmtMoney(e.amount, e.currency)}</strong></td>
                    <td style="font-size:12px;">${e.splits.map((s) => `${esc(s.full_name.split(" ")[0])}: ${fmtMoney(s.owed_amount, e.currency)}`).join(" · ")}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="6">No expenses recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("expenseForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const participantIds = Array.from(document.querySelectorAll(".exp-split-cb:checked")).map((cb) => Number(cb.value));
      try {
        await api(`/api/trips/${t.trip_id}/expenses`, {
          method: "POST",
          body: JSON.stringify({
            title: document.getElementById("expTitle").value,
            category: document.getElementById("expCategory").value,
            amount: document.getElementById("expAmount").value,
            paid_by: document.getElementById("expPaidBy").value,
            expense_date: document.getElementById("expDate").value,
            currency: t.currency,
            participant_ids: participantIds,
          }),
        });
        showToast("Expense and splits saved!");
        await loadOverview();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (state.activeSubtab === "balances") {
    const accepted = d.members.filter((m) => m.invitation_status === "accepted");
    body.innerHTML = `
      <div class="section-box">
        <h4>Member Net Balances (<code>vw_member_balances</code>)</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Member</th><th>Paid</th><th>Owed Share</th><th>Sent</th><th>Received</th><th>Net Pending Balance</th></tr></thead>
            <tbody>
              ${d.balances
                .map((b) => {
                  const cls = b.net_balance > 0.01 ? "money-pos" : b.net_balance < -0.01 ? "money-neg" : "";
                  const label =
                    b.net_balance > 0.01
                      ? `Owed +${fmtMoney(b.net_balance, t.currency)}`
                      : b.net_balance < -0.01
                      ? `Owes ${fmtMoney(Math.abs(b.net_balance), t.currency)}`
                      : "Settled (0.00)";
                  return `<tr>
                    <td><strong>${esc(b.full_name)}</strong></td>
                    <td>${fmtMoney(b.total_paid, t.currency)}</td>
                    <td>${fmtMoney(b.total_owed, t.currency)}</td>
                    <td>${fmtMoney(b.payments_sent, t.currency)}</td>
                    <td>${fmtMoney(b.payments_received, t.currency)}</td>
                    <td class="${cls}">${label}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="section-box">
          <h4>Suggested Settlement Transfers</h4>
          ${
            d.suggested_settlements.length
              ? `<table><thead><tr><th>From</th><th>To</th><th>Amount</th><th>Action</th></tr></thead><tbody>
                  ${d.suggested_settlements
                    .map(
                      (s) => `<tr>
                    <td>${esc(s.from_name)}</td>
                    <td>${esc(s.to_name)}</td>
                    <td><strong>${fmtMoney(s.amount, t.currency)}</strong></td>
                    <td><button class="btn-primary btn-sm" onclick="quickSettle(${t.trip_id}, ${s.from_user_id}, ${s.to_user_id}, ${s.amount})">Record Payment</button></td>
                  </tr>`
                    )
                    .join("")}
                </tbody></table>`
              : `<p style="font-size:13px;color:var(--green);font-weight:600;margin:0;">All balances are completely settled!</p>`
          }
        </div>

        <div class="section-box">
          <h4>Record Custom Settlement Payment</h4>
          <form id="paymentForm" class="inline-form" style="margin:0;">
            <div class="row-2">
              <select id="payFrom">${accepted.map((m) => `<option value="${m.user_id}">From: ${esc(m.full_name)}</option>`).join("")}</select>
              <select id="payTo">${accepted.map((m) => `<option value="${m.user_id}">To: ${esc(m.full_name)}</option>`).join("")}</select>
            </div>
            <div class="row-3">
              <input type="number" id="payAmount" placeholder="Amount" min="1" step="0.01" required />
              <select id="payMethod"><option value="upi">upi</option><option value="bank_transfer">bank_transfer</option><option value="cash">cash</option><option value="card">card</option></select>
              <input type="date" id="payDate" value="2026-12-08" required />
            </div>
            <input type="text" id="payNote" placeholder="Reference note (optional)" />
            <button type="submit" class="btn-primary btn-sm">Submit Settlement</button>
          </form>
        </div>
      </div>

      <div class="section-box">
        <h4>Payment History</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>From</th><th>To</th><th>Method</th><th>Amount</th><th>Status</th><th>Note</th><th></th></tr></thead>
            <tbody>
              ${d.payments.length
                ? d.payments
                    .map(
                      (p) => `<tr>
                    <td>${esc(p.payment_date)}</td>
                    <td>${esc(p.from_name)}</td>
                    <td>${esc(p.to_name)}</td>
                    <td>${esc(p.payment_method)}</td>
                    <td><strong>${fmtMoney(p.amount, t.currency)}</strong></td>
                    <td><span class="badge badge-${esc(p.status)}">${esc(p.status)}</span></td>
                    <td>${esc(p.reference_note || "—")}</td>
                    <td>${p.status === "pending" ? `<button class="btn-outline btn-sm" onclick="completePayment(${p.payment_id})">Mark Completed</button>` : ""}</td>
                  </tr>`
                    )
                    .join("")
                : `<tr><td colspan="8">No payments recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("paymentForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api(`/api/trips/${t.trip_id}/payments`, {
          method: "POST",
          body: JSON.stringify({
            from_user_id: Number(document.getElementById("payFrom").value),
            to_user_id: Number(document.getElementById("payTo").value),
            amount: document.getElementById("payAmount").value,
            payment_method: document.getElementById("payMethod").value,
            payment_date: document.getElementById("payDate").value,
            reference_note: document.getElementById("payNote").value,
          }),
        });
        showToast("Settlement payment recorded!");
        await loadOverview();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (state.activeSubtab === "reviews") {
    const accepted = d.members.filter((m) => m.invitation_status === "accepted");
    body.innerHTML = `
      <div class="section-box">
        <h4>Add Trip Review <span style="font-weight:400;color:var(--muted);font-size:12px;">(DB trigger enforces trip must be 'completed' &amp; reviewer must be accepted)</span></h4>
        <form id="reviewForm" class="inline-form" style="margin:0;">
          <div class="row-2">
            <select id="revUser">${accepted.map((m) => `<option value="${m.user_id}">${esc(m.full_name)}</option>`).join("")}</select>
            <input type="text" id="revTitle" placeholder="Review headline" required />
          </div>
          <div class="row-3">
            <input type="number" id="revOverall" min="1" max="5" value="5" placeholder="Overall (1-5)" required />
            <input type="number" id="revDest" min="1" max="5" value="5" placeholder="Destination (1-5)" required />
            <input type="number" id="revOrg" min="1" max="5" value="5" placeholder="Organization (1-5)" required />
          </div>
          <input type="text" id="revHighlights" placeholder="Highlights" />
          <textarea id="revComment" rows="2" placeholder="Review comment"></textarea>
          <button type="submit" class="btn-primary btn-sm">Submit Review</button>
        </form>
      </div>

      <div class="section-box">
        <h4>Submitted Reviews</h4>
        ${
          d.reviews.length
            ? d.reviews
                .map(
                  (r) => `<div style="border-bottom:1px solid var(--border); padding:10px 0;">
                <div style="display:flex;justify-content:space-between;">
                  <strong>${esc(r.review_title || "Review")}</strong>
                  <span class="badge badge-completed">★ ${r.overall_rating}/5</span>
                </div>
                <div style="font-size:12px;color:var(--muted);margin:3px 0;">By ${esc(r.reviewer_name)} · Dest ${r.destination_rating}/5 · Org ${r.organization_rating}/5</div>
                <p style="margin:6px 0 4px;font-size:13px;">${esc(r.review_comment)}</p>
                ${r.highlights ? `<div style="font-size:12px;color:var(--accent);">Highlights: ${esc(r.highlights)}</div>` : ""}
              </div>`
                )
                .join("")
            : `<p style="font-size:13px;color:var(--muted);margin:0;">No reviews yet.</p>`
        }
      </div>
    `;

    document.getElementById("reviewForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api(`/api/trips/${t.trip_id}/reviews`, {
          method: "POST",
          body: JSON.stringify({
            user_id: Number(document.getElementById("revUser").value),
            overall_rating: Number(document.getElementById("revOverall").value),
            destination_rating: Number(document.getElementById("revDest").value),
            organization_rating: Number(document.getElementById("revOrg").value),
            review_title: document.getElementById("revTitle").value,
            highlights: document.getElementById("revHighlights").value,
            review_comment: document.getElementById("revComment").value,
          }),
        });
        showToast("Review submitted!");
        await loadOverview();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }
}

window.respondInvite = async (tripId, userId, status) => {
  try {
    await api(`/api/trips/${tripId}/members/respond`, {
      method: "POST",
      body: JSON.stringify({ user_id: userId, invitation_status: status }),
    });
    showToast(`Invitation ${status}!`);
    await loadOverview();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.quickSettle = async (tripId, fromId, toId, amount) => {
  try {
    await api(`/api/trips/${tripId}/payments`, {
      method: "POST",
      body: JSON.stringify({
        from_user_id: fromId,
        to_user_id: toId,
        amount,
        payment_method: "upi",
        payment_date: "2026-12-08",
        reference_note: "Settled via suggested transfer",
      }),
    });
    showToast("Settlement recorded!");
    await loadOverview();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.completePayment = async (paymentId) => {
  try {
    await api(`/api/payments/${paymentId}/complete`, { method: "POST", body: "{}" });
    showToast("Payment marked completed!");
    await loadOverview();
  } catch (err) {
    showToast(err.message, true);
  }
};

async function loadFriendsView() {
  const [{ history }] = await Promise.all([api("/api/travel-history")]);
  const byUser = new Map();
  state.overview.users.forEach((u) => byUser.set(u.user_id, { user: u, trips: [] }));
  history.forEach((h) => {
    if (byUser.has(h.user_id)) byUser.get(h.user_id).trips.push(h);
  });

  document.getElementById("friendsGrid").innerHTML = Array.from(byUser.values())
    .map(({ user, trips }) => {
      const joined = trips.filter((x) => x.invitation_status === "accepted");
      const totalShare = joined.reduce((acc, x) => acc + Number(x.personal_trip_share || 0), 0);
      return `
      <div class="friend-card">
        <div style="display:flex;justify-content:space-between;align-items:start;">
          <div>
            <h3>${esc(user.full_name)}</h3>
            <div style="font-size:12px;color:var(--muted);">@${esc(user.username)} · ${esc(user.home_city)}</div>
          </div>
          <span class="badge badge-accepted">${joined.length} trips</span>
        </div>
        <p style="font-size:12px;color:var(--muted);margin:8px 0;">${esc(user.bio || "")}</p>
        <div style="font-size:12px;margin-bottom:8px;">Lifetime Share: <strong>${fmtMoney(totalShare, user.preferred_currency)}</strong></div>
        <div style="border-top:1px solid var(--border);padding-top:8px;">
          ${trips
            .map(
              (tr) => `<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
              <span>${esc(tr.trip_title)} <span class="badge badge-${esc(tr.invitation_status)}">${esc(tr.invitation_status)}</span></span>
              <span>${tr.user_rating ? `★${tr.user_rating}` : ""}</span>
            </div>`
            )
            .join("")}
        </div>
      </div>`;
    })
    .join("");
}

async function initSqlConsole() {
  const data = await api("/api/sql/presets");
  state.presets = data.presets;
  const sel = document.getElementById("sqlPresetSelect");
  sel.innerHTML = state.presets
    .map((p, idx) => `<option value="${idx}">${esc(p.id)}: ${esc(p.title)}</option>`)
    .join("");
  if (state.presets.length > 0) {
    document.getElementById("sqlEditor").value = state.presets[0].sql;
    await runSqlQuery();
  }
  sel.addEventListener("change", async () => {
    const p = state.presets[Number(sel.value)];
    document.getElementById("sqlEditor").value = p.sql;
    await runSqlQuery();
  });
}

async function runSqlQuery() {
  const sql = document.getElementById("sqlEditor").value;
  const meta = document.getElementById("sqlMeta");
  const out = document.getElementById("sqlResults");
  try {
    const t0 = performance.now();
    const res = await api("/api/sql/execute", {
      method: "POST",
      body: JSON.stringify({ sql }),
    });
    const ms = (performance.now() - t0).toFixed(1);
    meta.textContent = `${res.rows.length} row(s) returned in ${ms} ms`;
    if (res.rows.length === 0) {
      out.innerHTML = `<p style="font-size:13px;color:var(--muted);">Query returned 0 rows.</p>`;
      return;
    }
    out.innerHTML = `
      <table>
        <thead><tr>${res.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>
          ${res.rows
            .map((r) => `<tr>${res.columns.map((c) => `<td>${esc(r[c])}</td>`).join("")}</tr>`)
            .join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    meta.textContent = "Query Error";
    out.innerHTML = `<div style="color:var(--red);font-size:13px;padding:10px;background:var(--red-soft);border-radius:7px;">${esc(err.message)}</div>`;
  }
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".view-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`view-${btn.dataset.view}`).classList.add("active");
    if (btn.dataset.view === "friends") await loadFriendsView();
    if (btn.dataset.view === "sql" && state.presets.length === 0) await initSqlConsole();
  });
});

document.getElementById("toggleNewTripBtn").addEventListener("click", () => {
  document.getElementById("newTripForm").classList.toggle("hidden");
});

document.getElementById("newTripForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/trips", {
      method: "POST",
      body: JSON.stringify({
        title: document.getElementById("newTripTitle").value,
        start_date: document.getElementById("newTripStart").value,
        end_date: document.getElementById("newTripEnd").value,
        created_by: Number(document.getElementById("newTripCreator").value),
        budget_per_person: document.getElementById("newTripBudget").value || null,
      }),
    });
    document.getElementById("newTripForm").reset();
    document.getElementById("newTripForm").classList.add("hidden");
    state.selectedTripId = res.trip_id;
    showToast("New trip created!");
    await loadOverview();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("runSqlBtn").addEventListener("click", runSqlQuery);

document.getElementById("resetSeedBtn").addEventListener("click", async () => {
  try {
    await api("/api/reset-seed", { method: "POST", body: "{}" });
    state.selectedTripId = null;
    showToast("Database reset to original seed dataset!");
    await loadOverview();
  } catch (err) {
    showToast(err.message, true);
  }
});

loadOverview().catch((err) => showToast(err.message, true));
