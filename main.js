const element = (id) => document.getElementById(id);
const canvas = element('glCanvas');
const context = canvas.getContext('2d');
const objectSelect = element('objectSelect');
const massInput = element('massInput');
const forceX = element('forceX');
const forceY = element('forceY');
const startButton = element('startBtn');
const pauseButton = element('pauseBtn');
const applyButton = element('applyForceBtn');
const summary = element('summary');
const palette = ['#6af0db', '#91baff', '#ffc480', '#dda9ff', '#ff9eb3'];
const objects = [];
let selected = null;
let running = false;
let friction = 0.1;
let gravity = true;
let lastFrame;
let lastReading = 0;

function acceleration(object) {
  return {
    x: (object.fx - friction * object.vx) / object.mass,
    y: (object.fy - friction * object.vy) / object.mass + (gravity ? 350 : 0),
  };
}

function pair(x, y, decimals = 1) {
  return [x.toFixed(decimals), y.toFixed(decimals)].join(', ');
}

function updateReadings() {
  const a = selected && acceleration(selected);
  const values = selected ? [
    pair(selected.x, selected.y),
    pair(selected.vx, selected.vy),
    pair(a.x, a.y),
  ] : ['—', '—', '—'];
  ['positionReading', 'velocityReading', 'accelerationReading'].forEach((id, index) => {
    const output = element(id);
    if (output.textContent !== values[index]) output.textContent = values[index];
  });
}

function updateTransport() {
  startButton.disabled = running || objects.length === 0;
  pauseButton.disabled = !running;
  const status = element('status');
  status.textContent = running ? 'Running' : 'Paused';
  status.classList.toggle('running', running);
  element('objectCount').value = objects.length === 1 ? '1 object' : `${objects.length} objects`;
}

function updateForceControls() {
  element('forceXValue').value = `${forceX.value} N`;
  element('forceYValue').value = `${forceY.value} N`;
}

function selectObject(object) {
  selected = object;
  objectSelect.value = object?.id ?? '';
  for (const control of [objectSelect, massInput, forceX, forceY, applyButton]) {
    control.disabled = !object;
  }
  massInput.value = object?.mass ?? 1;
  element('massValue').value = `${Number(massInput.value).toFixed(1)} kg`;
  forceX.value = object?.fx ?? 0;
  forceY.value = object?.fy ?? 0;
  updateForceControls();
  element('forceFeedback').textContent = object ? `Current force: (${pair(object.fx, object.fy, 0)}) N` : '';
  updateReadings();
}

function addObject() {
  const id = objects.length + 1;
  const object = {
    id, name: `Object ${id}`,
    x: canvas.width * (id === 1 ? 0.46 : 0.22 + Math.random() * 0.56),
    y: canvas.height * (id === 1 ? 0.46 : 0.22 + Math.random() * 0.56),
    vx: 0, vy: 0, fx: 0, fy: 0, distance: 0,
    mass: Number(massInput.value),
    color: palette[(id - 1) % palette.length],
    trail: [],
  };
  objects.push(object);
  objectSelect.add(new Option(object.name, id));
  selectObject(object);
  updateTransport();
}

function radius(object) {
  return 19 + Math.sqrt(object.mass) * 5;
}

function updatePhysics(dt) {
  for (const object of objects) {
    const previousX = object.x;
    const previousY = object.y;
    const force = acceleration(object);
    object.vx += force.x * dt;
    object.vy += force.y * dt;
    object.x += object.vx * dt;
    object.y += object.vy * dt;
    const edge = radius(object);
    for (const [axis, velocity, limit] of [['x', 'vx', canvas.width], ['y', 'vy', canvas.height]]) {
      const position = object[axis];
      const clamped = Math.max(edge, Math.min(limit - edge, position));
      if (position !== clamped) {
        object[axis] = clamped;
        object[velocity] *= -0.46;
      }
    }
    object.distance += Math.hypot(object.x - previousX, object.y - previousY);
    object.trail.push({ x: object.x, y: object.y });
    if (object.trail.length > 180) object.trail.shift();
  }
}

function drawArrow(x, y, dx, dy, color) {
  const length = Math.hypot(dx, dy);
  if (length < 5) return;
  const scale = Math.min(1, 115 / length);
  const endX = x + dx * scale;
  const endY = y + dy * scale;
  const angle = Math.atan2(dy, dx);
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(endX, endY);
  for (const offset of [-0.52, 0.52]) {
    context.moveTo(endX, endY);
    context.lineTo(endX - 9 * Math.cos(angle + offset), endY - 9 * Math.sin(angle + offset));
  }
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.stroke();
}

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  for (const object of objects) {
    const { x, y, id, color, trail } = object;
    const size = radius(object);
    if (trail.length > 1) {
      context.beginPath();
      context.moveTo(trail[0].x, trail[0].y);
      for (const point of trail) context.lineTo(point.x, point.y);
      context.strokeStyle = '#8299c2a0';
      context.lineWidth = 2;
      context.stroke();
    }

    if (object === selected) {
      context.beginPath();
      context.arc(x, y, size + 8, 0, 2 * Math.PI);
      context.fillStyle = color + '25';
      context.fill();
      context.strokeStyle = color + '99';
      context.lineWidth = 1;
      context.stroke();
    }
    context.beginPath();
    context.arc(x, y, size, 0, 2 * Math.PI);
    const gradient = context.createRadialGradient(x - size / 3, y - size / 3, 2, x, y, size);
    gradient.addColorStop(0, '#f0fffc');
    gradient.addColorStop(0.48, color);
    gradient.addColorStop(1, color + 'a8');
    context.fillStyle = gradient;
    context.fill();
    context.fillStyle = '#102638';
    context.font = 'bold 15px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(id, x, y);

    drawArrow(x, y, object.vx * 0.45, object.vy * 0.45, '#5df4ba');
    drawArrow(x, y, object.fx * 0.25, object.fy * 0.25, '#ffad72');
  }
}

function frame(timestamp) {
  const dt = Math.min(0.033, (timestamp - (lastFrame ?? timestamp)) / 1000);
  lastFrame = timestamp;
  if (running) {
    updatePhysics(dt);
    if (timestamp - lastReading >= 80) {
      updateReadings();
      lastReading = timestamp;
    }
  }
  render();
  requestAnimationFrame(frame);
}

function showSummary() {
  const table = document.createElement('table');
  table.setAttribute('aria-label', 'Latest paused simulation');
  const headings = table.createTHead().insertRow();
  for (const title of ['Object', 'Position (px)', 'Velocity (px/s)', 'Acceleration (px/s²)', 'Mass (kg)', 'Force (N)', 'Distance (px)']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = title;
    headings.append(cell);
  }
  const body = table.createTBody();
  for (const object of objects) {
    const a = acceleration(object);
    const row = body.insertRow();
    for (const value of [
      object.name, pair(object.x, object.y), pair(object.vx, object.vy), pair(a.x, a.y),
      object.mass.toFixed(1), pair(object.fx, object.fy, 0), object.distance.toFixed(1),
    ]) row.insertCell().textContent = value;
  }
  summary.replaceChildren(table);
}

startButton.addEventListener('click', () => {
  running = true;
  lastFrame = undefined;
  updateTransport();
  pauseButton.focus();
});

pauseButton.addEventListener('click', () => {
  running = false;
  updateTransport();
  updateReadings();
  showSummary();
  startButton.focus();
});

element('resetBtn').addEventListener('click', () => {
  objects.length = 0;
  objectSelect.replaceChildren(new Option('No objects', ''));
  running = false;
  selectObject(null);
  updateTransport();
  const message = document.createElement('p');
  message.textContent = 'Add an object to start a new run.';
  summary.replaceChildren(message);
});

element('newObjBtn').addEventListener('click', () => {
  if (objects.length === 0) objectSelect.replaceChildren();
  addObject();
});
objectSelect.addEventListener('change', () => selectObject(objects[objectSelect.selectedIndex]));
canvas.addEventListener('click', (event) => {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
  const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
  const object = objects.findLast((candidate) => Math.hypot(x - candidate.x, y - candidate.y) <= radius(candidate) + 8);
  if (object) selectObject(object);
});

massInput.addEventListener('input', () => {
  selected.mass = Number(massInput.value);
  element('massValue').value = `${selected.mass.toFixed(1)} kg`;
  updateReadings();
});
element('frictionInput').addEventListener('input', (event) => {
  friction = Number(event.target.value);
  element('frictionValue').value = friction.toFixed(2);
  updateReadings();
});
element('gravityToggle').addEventListener('change', (event) => {
  gravity = event.target.checked;
  updateReadings();
});
forceX.addEventListener('input', updateForceControls);
forceY.addEventListener('input', updateForceControls);
applyButton.addEventListener('click', () => {
  selected.fx = Number(forceX.value);
  selected.fy = Number(forceY.value);
  element('forceFeedback').textContent = `Current force: (${pair(selected.fx, selected.fy, 0)}) N`;
  updateReadings();
});

addObject();
requestAnimationFrame(frame);
