const byId = id => document.getElementById(id);
const value = id => byId(id).value.trim();
const list = id => value(id).split(',').map(item => item.trim()).filter(Boolean);
const notice = message => { byId('status').textContent = message; };

async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
    const headers = {};
    if (method !== 'GET') {
        const readToken = () => document.cookie.split('; ').find(s => s.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);
        if (!readToken()) await fetch('/api/auth/csrf');
        const token = readToken();
        if (!token) throw new Error('Could not obtain a form token. Allow cookies and try again.');
        headers['X-XSRF-TOKEN'] = decodeURIComponent(token);
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, { method, headers, body: JSON.stringify(body) });
    if (response.status === 204) return {};
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || result.message || ('Request failed (' + response.status + ')'));
    return result;
}

function bind(id, event, action) {
    byId(id)?.addEventListener(event, async e => {
        e.preventDefault();
        try {
            notice('');
            await action(e);
        } catch (error) {
            notice(error.message);
        }
    });
}

function renderRows(id, rows, describe, tag = 'p') {
    const container = byId(id);
    container.replaceChildren();
    if (!rows.length) container.textContent = 'No results.';
    for (const row of rows) {
        const item = document.createElement(tag);
        item.textContent = describe(row);
        container.append(item);
    }
}

async function jobs() {
    const query = new URLSearchParams();
    for (const [name, id] of Object.entries({salaryRange: 'filterSalary', difficulty: 'filterDifficulty',
            skill: 'filterSkill', minRating: 'filterRating'})) {
        if (value(id)) query.set(name, value(id));
    }
    const rows = await request('/api/jobs?' + query);
    renderRows('jobList', rows, job => [job.title, job.description, job.salaryRange, job.difficulty,
        job.requiredSkills.join(', '), job.benefits.join(', '), job.employerUsername].join(' · '), 'li');
    for (const [index, job] of rows.entries()) {
        const item = byId('jobList').children[index];
        const form = document.createElement('form');
        const field = document.createElement('input');
        field.placeholder = 'Add a comment';
        field.required = true;
        const button = document.createElement('button');
        button.textContent = 'Comment';
        form.append(field, button);
        item.append(form);
        const comments = await request('/api/comments?' + new URLSearchParams({jobId: job.id}));
        for (const comment of comments) {
            const paragraph = document.createElement('p');
            paragraph.textContent = comment.commenter + ': ' + comment.content;
            item.append(paragraph);
        }
        form.addEventListener('submit', async event => {
            event.preventDefault();
            try {
                await request('/api/comments', {jobId: job.id, content: field.value});
                await jobs();
            } catch (error) { notice(error.message); }
        });
    }
}

async function matches() {
    renderRows('matchList', await request('/api/matches'), String, 'li');
}

async function initialise() {
    const publicPage = /\/(register|login|jobseeker-login|employer-login|faq)\.html$/.test(location.pathname);
    if (!publicPage) {
        const response = await fetch('/api/auth/session');
        if (response.status === 401) { location.replace('/login.html'); return; }
        if (!response.ok) throw new Error('Could not read the current session.');
        const account = await response.json();
        if (byId('adminLink')) byId('adminLink').hidden = !account.admin;
        if (byId('notificationList') && account.userType === 'jobseeker')
            renderRows('notificationList', await request('/api/notifications'), n => n.message);
        if (byId('skillsSection')) byId('skillsSection').hidden = account.userType !== 'jobseeker';
        if (byId('personalDataForm')) {
            const profile = await request('/api/user/profile');
            for (const key of ['personalId', 'phoneNumber', 'address']) byId(key).value = profile[key] || '';
            byId('userSkills').value = (profile.skills || []).join(', ');
            byId('profileContent').disabled = false;
        }
        if (byId('jobList')) await jobs();
        if (byId('matchList')) await matches();
    }
    if (byId('userType') && new URLSearchParams(location.search).get('type') === 'employer')
        byId('userType').value = 'employer';
}

bind('loginForm', 'submit', async () => {
    const account = await request('/api/auth/login', {username: value('username'), password: byId('password').value});
    location.assign(account.wasLocked ? '/change-password.html' : '/index.html');
});
bind('registerForm', 'submit', async () => {
    await request('/api/auth/register', {username: value('username'), password: byId('password').value, userType: value('userType')});
    location.assign('/login.html');
});
bind('logoutButton', 'click', async () => { await request('/api/auth/logout', undefined, 'POST'); location.assign('/login.html'); });
bind('changePasswordForm', 'submit', async () => {
    notice((await request('/api/auth/change-password', {currentPassword: byId('oldPassword').value, newPassword: byId('newPassword').value})).message);
    byId('changePasswordForm').reset();
});
bind('addJobForm', 'submit', async () => {
    notice((await request('/api/jobs', {title: value('jobTitle'), description: value('jobDesc'), requirements: list('jobReqs'),
        salaryRange: value('salaryRange'), difficulty: value('difficulty'), requiredSkills: list('requiredSkills'), benefits: list('benefits')})).message);
    byId('addJobForm').reset();
});
bind('applicantForm', 'submit', async () => notice((await request('/api/applicants', {name: value('applicantName'), skills: list('applicantSkills')})).message));
bind('personalDataForm', 'submit', async () => notice((await request('/api/user/personal-data', {personalId: value('personalId'),
    phoneNumber: value('phoneNumber'), address: value('address')})).message));
bind('skillsForm', 'submit', async () => notice((await request('/api/user/skills', {skills: list('userSkills')})).message));
bind('ratingForm', 'submit', async () => notice((await request('/api/ratings', {target: value('targetUsername'), score: Number(value('ratingScore')), review: value('ratingReview')})).message));
bind('ratingsButton', 'click', async () => renderRows('ratingsList', await request('/api/ratings?' + new URLSearchParams({target: value('viewTargetUsername')})), row => row.score + ' · ' + row.review));
bind('filterButton', 'click', jobs);
bind('matchButton', 'click', matches);
bind('adminForm', 'submit', async event => {
    const target = value('adminTarget');
    const deleting = event.submitter.value === 'delete';
    if (!confirm((deleting ? 'Delete ' : 'Ban ') + target + '?')) return;
    const path = '/api/admin/users/' + encodeURIComponent(target);
    notice((await request(deleting ? path : path + '/ban', undefined, deleting ? 'DELETE' : 'POST')).message);
});
for (const id of ['password', 'newPassword']) {
    if (typeof updatePasswordStrength === 'function') byId(id)?.addEventListener('input', updatePasswordStrength);
}
initialise().catch(error => notice(error.message));
