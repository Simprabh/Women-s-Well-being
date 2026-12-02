let contacts = JSON.parse(localStorage.getItem("contacts") || "[]");

function render() {
  const list = document.getElementById("list");
  list.innerHTML = "";
  contacts.forEach((c, i) => {
    const li = document.createElement("li");
    li.textContent = c.name + " (" + c.phone + ") ";
    const del = document.createElement("button");
    del.textContent = "Remove";
    del.onclick = () => { contacts.splice(i, 1); save(); };
    li.appendChild(del);
    list.appendChild(li);
  });
}

function save() {
  localStorage.setItem("contacts", JSON.stringify(contacts));
  render();
}

document.getElementById("add").onclick = () => {
  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();
  if (name && phone) {
    contacts.push({ name, phone });
    document.getElementById("name").value = "";
    document.getElementById("phone").value = "";
    save();
  }
};

document.getElementById("sosBtn").onclick = () => {
  const status = document.getElementById("status");
  if (!contacts.length) { status.textContent = "Add at least one contact first."; return; }
  navigator.geolocation.getCurrentPosition(pos => {
    const link = "https://maps.google.com/?q=" + pos.coords.latitude + "," + pos.coords.longitude;
    const msg = encodeURIComponent("I need help! My location: " + link);
    const numbers = contacts.map(c => c.phone).join(",");
    window.location.href = "sms:" + numbers + "?body=" + msg;
  }, () => {
    status.textContent = "Could not get location. Please allow location access.";
  });
};

render();