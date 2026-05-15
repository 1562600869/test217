let currentUser = null;
let appData = null;

async function api(url, data = null) {
    const options = data ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    } : {};
    const res = await fetch(url, options);
    return res.json();
}

async function loadData() {
    appData = await api('/api/data');
}

function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    api('/api/login', { username, password }).then(res => {
        if (res.success) {
            currentUser = res.user;
            showApp();
        } else {
            alert(res.message);
        }
    });
}

function logout() {
    currentUser = null;
    document.getElementById('login-page').classList.remove('hidden');
    document.getElementById('app-page').classList.add('hidden');
}

function showApp() {
    document.getElementById('login-page').classList.add('hidden');
    document.getElementById('app-page').classList.remove('hidden');
    document.getElementById('user-name').textContent = currentUser.name;
    document.getElementById('user-role').textContent = {
        admin: '管理员',
        teacher: '教师',
        student: '学生'
    }[currentUser.role];
    buildNav();
    loadData().then(() => {
        if (currentUser.role === 'student') showPage('courses');
        else if (currentUser.role === 'teacher') showPage('my-courses');
        else showPage('course-audit');
    });
}

function buildNav() {
    const menu = document.getElementById('nav-menu');
    let items = [];
    if (currentUser.role === 'admin') {
        items = [
            { id: 'course-audit', label: '📋 课程审核' },
            { id: 'all-scores', label: '📊 成绩查询' },
            { id: 'stats', label: '📈 成绩统计' },
            { id: 'rankings', label: '🏆 排名查看' },
            { id: 'makeup', label: '🔄 补考管理' }
        ];
    } else if (currentUser.role === 'teacher') {
        items = [
            { id: 'my-courses', label: '📚 我的课程' },
            { id: 'create-course', label: '➕ 创建课程' },
            { id: 'score-entry', label: '✏️ 成绩录入' },
            { id: 'my-scores', label: '📊 成绩查询' }
        ];
    } else {
        items = [
            { id: 'courses', label: '📚 课程列表' },
            { id: 'my-courses-student', label: '📋 我的课程' },
            { id: 'my-scores-student', label: '📊 我的成绩' },
            { id: 'my-rank', label: '🏆 我的排名' }
        ];
    }
    menu.innerHTML = items.map(item => 
        `<div class="nav-item" data-id="${item.id}" onclick="showPage('${item.id}')">${item.label}</div>`
    ).join('');
}

function showPage(pageId) {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.id === pageId);
    });
    loadData().then(() => {
        const content = document.getElementById('content-area');
        switch (pageId) {
            case 'course-audit': content.innerHTML = renderCourseAudit(); break;
            case 'all-scores': content.innerHTML = renderAllScores(); break;
            case 'stats': content.innerHTML = renderStats(); break;
            case 'rankings': content.innerHTML = renderRankings(); break;
            case 'makeup': content.innerHTML = renderMakeup(); break;
            case 'my-courses': content.innerHTML = renderTeacherCourses(); break;
            case 'create-course': content.innerHTML = renderCreateCourse(); break;
            case 'score-entry': content.innerHTML = renderScoreEntry(); break;
            case 'my-scores': content.innerHTML = renderTeacherScores(); break;
            case 'courses': content.innerHTML = renderStudentCourses(); break;
            case 'my-courses-student': content.innerHTML = renderStudentMyCourses(); break;
            case 'my-scores-student': content.innerHTML = renderStudentScores(); break;
            case 'my-rank': content.innerHTML = renderStudentRank(); break;
        }
    });
}

function renderCourseAudit() {
    const pending = appData.courses.filter(c => c.status === 'pending');
    return `
        <div class="content-card">
            <h2>课程审核</h2>
            <table>
                <thead>
                    <tr>
                        <th>课程名称</th><th>授课教师</th><th>名额</th><th>平时占比</th><th>期中占比</th><th>期末占比</th><th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${pending.map(c => {
                        const w = JSON.parse(c.weight);
                        return `<tr>
                            <td>${c.name}</td>
                            <td>${c.teacherName}</td>
                            <td>${c.quota}</td>
                            <td>${w.regular}%</td>
                            <td>${w.midterm}%</td>
                            <td>${w.final}%</td>
                            <td><button class="btn btn-success btn-sm" onclick="approveCourse('${c.id}')">通过</button></td>
                        </tr>`;
                    }).join('')}
                    ${pending.length === 0 ? '<tr><td colspan="7" style="text-align:center">暂无待审核课程</td></tr>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

function approveCourse(courseId) {
    api('/api/course/approve', { courseId }).then(() => showPage('course-audit'));
}

function renderTeacherCourses() {
    const courses = appData.courses.filter(c => c.teacherId === currentUser.id);
    return `
        <div class="content-card">
            <h2>我的课程</h2>
            <table>
                <thead>
                    <tr>
                        <th>课程名称</th><th>名额</th><th>已选人数</th><th>状态</th>
                    </tr>
                </thead>
                <tbody>
                    ${courses.map(c => {
                        const enrolled = appData.enrollments.filter(e => e.courseId === c.id).length;
                        return `<tr>
                            <td>${c.name}</td>
                            <td>${c.quota}</td>
                            <td>${enrolled}</td>
                            <td><span class="badge ${c.status === 'approved' ? 'badge-approved' : 'badge-pending'}">${c.status === 'approved' ? '已通过' : '待审核'}</span></td>
                        </tr>`;
                    }).join('')}
                    ${courses.length === 0 ? '<tr><td colspan="4" style="text-align:center">暂无课程</td></tr>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

function renderCreateCourse() {
    return `
        <div class="content-card">
            <h2>创建课程</h2>
            <div class="form-group">
                <label>课程名称</label>
                <input type="text" id="course-name">
            </div>
            <div class="form-group">
                <label>选课名额</label>
                <input type="number" id="course-quota" value="50">
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>平时成绩占比(%)</label>
                    <input type="number" id="weight-regular" value="30">
                </div>
                <div class="form-group">
                    <label>期中成绩占比(%)</label>
                    <input type="number" id="weight-midterm" value="30">
                </div>
                <div class="form-group">
                    <label>期末成绩占比(%)</label>
                    <input type="number" id="weight-final" value="40">
                </div>
            </div>
            <button class="btn btn-primary" onclick="createCourse()">创建课程</button>
        </div>
    `;
}

function createCourse() {
    const name = document.getElementById('course-name').value;
    const quota = document.getElementById('course-quota').value;
    const weight = JSON.stringify({
        regular: parseInt(document.getElementById('weight-regular').value),
        midterm: parseInt(document.getElementById('weight-midterm').value),
        final: parseInt(document.getElementById('weight-final').value)
    });
    api('/api/course/create', {
        name, quota, weight,
        teacherId: currentUser.id,
        teacherName: currentUser.name
    }).then(() => showPage('my-courses'));
}

function renderStudentCourses() {
    const approved = appData.courses.filter(c => c.status === 'approved');
    const myEnrollments = appData.enrollments.filter(e => e.studentId === currentUser.id).map(e => e.courseId);
    return `
        <div class="content-card">
            <h2>可选课程</h2>
            <table>
                <thead>
                    <tr>
                        <th>课程名称</th><th>授课教师</th><th>已选/名额</th><th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${approved.map(c => {
                        const enrolled = appData.enrollments.filter(e => e.courseId === c.id).length;
                        const hasEnrolled = myEnrollments.includes(c.id);
                        return `<tr>
                            <td>${c.name}</td>
                            <td>${c.teacherName}</td>
                            <td>${enrolled}/${c.quota}</td>
                            <td>${hasEnrolled ? 
                                '<span class="badge badge-approved">已选</span>' : 
                                enrolled >= c.quota ? 
                                '<span class="badge badge-fail">已满</span>' :
                                `<button class="btn btn-primary btn-sm" onclick="enrollCourse('${c.id}')">选课</button>`
                            }</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function enrollCourse(courseId) {
    api('/api/course/enroll', {
        courseId,
        studentId: currentUser.id,
        studentName: currentUser.name,
        studentClass: currentUser.class || '未知班级'
    }).then(res => {
        if (res.success) showPage('courses');
        else alert(res.message);
    });
}

function renderStudentMyCourses() {
    const myEnrollments = appData.enrollments.filter(e => e.studentId === currentUser.id);
    return `
        <div class="content-card">
            <h2>我的课程</h2>
            <table>
                <thead>
                    <tr>
                        <th>课程名称</th><th>授课教师</th>
                    </tr>
                </thead>
                <tbody>
                    ${myEnrollments.map(e => `<tr><td>${e.courseName}</td><td>${e.teacherName}</td></tr>`).join('')}
                    ${myEnrollments.length === 0 ? '<tr><td colspan="2" style="text-align:center">暂无已选课程</td></tr>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

function renderScoreEntry() {
    const myCourses = appData.courses.filter(c => c.teacherId === currentUser.id && c.status === 'approved');
    return `
        <div class="content-card">
            <h2>成绩录入</h2>
            <div class="form-group">
                <label>选择课程</label>
                <select id="score-course" onchange="renderScoreTable()">
                    <option value="">请选择课程</option>
                    ${myCourses.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                </select>
            </div>
            <div id="score-table-area"></div>
        </div>
    `;
}

function renderScoreTable() {
    const courseId = document.getElementById('score-course').value;
    if (!courseId) {
        document.getElementById('score-table-area').innerHTML = '';
        return;
    }
    const course = appData.courses.find(c => c.id === courseId);
    const students = appData.enrollments.filter(e => e.courseId === courseId);
    const scores = appData.scores.filter(s => s.courseId === courseId);
    
    document.getElementById('score-table-area').innerHTML = `
        <p>成绩权重：平时${JSON.parse(course.weight).regular}% + 期中${JSON.parse(course.weight).midterm}% + 期末${JSON.parse(course.weight).final}%</p>
        <table>
            <thead>
                <tr>
                    <th>学生姓名</th><th>班级</th><th>平时成绩</th><th>期中成绩</th><th>期末成绩</th><th>综合成绩</th>
                </tr>
            </thead>
            <tbody>
                ${students.map(s => {
                    const score = scores.find(sc => sc.studentId === s.studentId);
                    return `<tr data-student="${s.studentId}">
                        <td>${s.studentName}</td>
                        <td>${s.studentClass}</td>
                        <td><input type="number" class="score-input regular" min="0" max="100" value="${score?.regularScore || ''}" oninput="calcFinal(this)"></td>
                        <td><input type="number" class="score-input midterm" min="0" max="100" value="${score?.midtermScore || ''}" oninput="calcFinal(this)"></td>
                        <td><input type="number" class="score-input final" min="0" max="100" value="${score?.finalScore || ''}" oninput="calcFinal(this)"></td>
                        <td class="final-score">${score?.finalScore || '-'}</td>
                    </tr>`;
                }).join('')}
            </tbody>
        </table>
        <br>
        <button class="btn btn-primary" onclick="saveScores('${courseId}', '${course.weight}')">保存成绩</button>
    `;
}

function calcFinal(input) {
    const tr = input.closest('tr');
    const regular = parseFloat(tr.querySelector('.regular').value) || 0;
    const midterm = parseFloat(tr.querySelector('.midterm').value) || 0;
    const final = parseFloat(tr.querySelector('.final').value) || 0;
    const courseId = document.getElementById('score-course').value;
    const course = appData.courses.find(c => c.id === courseId);
    const weight = JSON.parse(course.weight);
    const total = (regular * weight.regular + midterm * weight.midterm + final * weight.final) / 100;
    tr.querySelector('.final-score').textContent = total.toFixed(1);
}

function saveScores(courseId, weight) {
    const scores = [];
    document.querySelectorAll('tbody tr').forEach(tr => {
        const regular = tr.querySelector('.regular').value;
        const midterm = tr.querySelector('.midterm').value;
        const final = tr.querySelector('.final').value;
        if (regular || midterm || final) {
            scores.push({
                courseId,
                studentId: tr.dataset.student,
                studentName: tr.querySelector('td:first-child').textContent,
                studentClass: tr.querySelector('td:nth-child(2)').textContent,
                regularScore: regular || '0',
                midtermScore: midterm || '0',
                finalScore: final || '0',
                weight
            });
        }
    });
    api('/api/score/save', { scores }).then(() => alert('保存成功'));
}

function renderStudentScores() {
    const scores = appData.scores.filter(s => s.studentId === currentUser.id);
    return `
        <div class="content-card">
            <h2>我的成绩</h2>
            <table>
                <thead>
                    <tr>
                        <th>课程名称</th><th>平时</th><th>期中</th><th>期末</th><th>综合</th><th>补考</th><th>最终</th>
                    </tr>
                </thead>
                <tbody>
                    ${scores.map(s => {
                        const course = appData.courses.find(c => c.id === s.courseId);
                        const final = parseFloat(s.finalScore);
                        return `<tr>
                            <td>${course?.name || '未知课程'}</td>
                            <td>${s.regularScore}</td>
                            <td>${s.midtermScore}</td>
                            <td>${s.finalScore}</td>
                            <td style="color:${parseFloat(s.finalScore) < 60 ? 'red' : 'green'};font-weight:bold">${s.finalScore}</td>
                            <td>${s.makeupScore || '-'}</td>
                            <td style="color:${final < 60 ? 'red' : 'green'};font-weight:bold">${final.toFixed(1)}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
            <br>
            <button class="btn btn-primary" onclick="printTranscript()">打印成绩单</button>
        </div>
    `;
}

function printTranscript() {
    const scores = appData.scores.filter(s => s.studentId === currentUser.id);
    document.getElementById('print-body').innerHTML = `
        <p><strong>学生姓名：</strong>${currentUser.name}</p>
        <p><strong>学生班级：</strong>${currentUser.class || '未知'}</p>
        <br>
        <table border="1" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse">
            <thead>
                <tr style="background:#f5f5f5">
                    <th>课程名称</th><th>平时</th><th>期中</th><th>期末</th><th>综合</th><th>补考</th><th>最终</th>
                </tr>
            </thead>
            <tbody>
                ${scores.map(s => {
                    const course = appData.courses.find(c => c.id === s.courseId);
                    const final = parseFloat(s.finalScore);
                    return `<tr>
                        <td>${course?.name || '未知'}</td>
                        <td>${s.regularScore}</td>
                        <td>${s.midtermScore}</td>
                        <td>${s.finalScore}</td>
                        <td>${s.finalScore}</td>
                        <td>${s.makeupScore || '-'}</td>
                        <td>${final.toFixed(1)}</td>
                    </tr>`;
                }).join('')}
            </tbody>
        </table>
    `;
    document.getElementById('print-date').textContent = new Date().toLocaleDateString();
    document.getElementById('print-modal').classList.remove('hidden');
}

function doPrint() {
    window.print();
}

function closePrint() {
    document.getElementById('print-modal').classList.add('hidden');
}

function renderAllScores() {
    return `
        <div class="content-card">
            <h2>所有成绩</h2>
            <table>
                <thead>
                    <tr>
                        <th>学生姓名</th><th>班级</th><th>课程名称</th><th>授课教师</th><th>综合成绩</th>
                    </tr>
                </thead>
                <tbody>
                    ${appData.scores.map(s => {
                        const course = appData.courses.find(c => c.id === s.courseId);
                        return `<tr>
                            <td>${s.studentName}</td>
                            <td>${s.studentClass}</td>
                            <td>${course?.name || '未知'}</td>
                            <td>${course?.teacherName || '未知'}</td>
                            <td style="color:${parseFloat(s.finalScore) < 60 ? 'red' : 'green'};font-weight:bold">${s.finalScore}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderTeacherScores() {
    const myCourseIds = appData.courses.filter(c => c.teacherId === currentUser.id).map(c => c.id);
    const scores = appData.scores.filter(s => myCourseIds.includes(s.courseId));
    return `
        <div class="content-card">
            <h2>学生成绩</h2>
            <table>
                <thead>
                    <tr>
                        <th>学生姓名</th><th>班级</th><th>课程名称</th><th>平时</th><th>期中</th><th>期末</th><th>综合</th>
                    </tr>
                </thead>
                <tbody>
                    ${scores.map(s => {
                        const course = appData.courses.find(c => c.id === s.courseId);
                        return `<tr>
                            <td>${s.studentName}</td>
                            <td>${s.studentClass}</td>
                            <td>${course?.name || '未知'}</td>
                            <td>${s.regularScore}</td>
                            <td>${s.midtermScore}</td>
                            <td>${s.finalScore}</td>
                            <td style="color:${parseFloat(s.finalScore) < 60 ? 'red' : 'green'};font-weight:bold">${s.finalScore}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderStats() {
    const allScores = appData.scores.map(s => parseFloat(s.finalScore));
    const avg = allScores.length ? (allScores.reduce((a,b) => a+b, 0) / allScores.length).toFixed(1) : 0;
    const passCount = allScores.filter(s => s >= 60).length;
    const passRate = allScores.length ? ((passCount / allScores.length) * 100).toFixed(1) : 0;
    const max = allScores.length ? Math.max(...allScores).toFixed(1) : 0;
    const min = allScores.length ? Math.min(...allScores).toFixed(1) : 0;
    
    const dist = { '0-59': 0, '60-69': 0, '70-79': 0, '80-89': 0, '90-100': 0 };
    allScores.forEach(s => {
        if (s < 60) dist['0-59']++;
        else if (s < 70) dist['60-69']++;
        else if (s < 80) dist['70-79']++;
        else if (s < 90) dist['80-89']++;
        else dist['90-100']++;
    });
    const maxCount = Math.max(...Object.values(dist), 1);
    
    return `
        <div class="content-card">
            <h2>成绩统计</h2>
            <div class="stats-grid">
                <div class="stat-card"><div class="number">${avg}</div><div class="label">平均分</div></div>
                <div class="stat-card"><div class="number">${passRate}%</div><div class="label">及格率</div></div>
                <div class="stat-card"><div class="number">${max}</div><div class="label">最高分</div></div>
                <div class="stat-card"><div class="number">${min}</div><div class="label">最低分</div></div>
            </div>
            <div class="distribution">
                <h3>分数分布（正态分布）</h3>
                <div class="chart">
                    ${Object.entries(dist).map(([k, v]) => `
                        <div class="chart-bar" style="height:${(v/maxCount)*180}px">
                            <span class="bar-value">${v}</span>
                            <span class="bar-label">${k}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

function calculateRankings(studentId = null) {
    const studentScores = {};
    appData.scores.forEach(s => {
        if (!studentScores[s.studentId]) {
            studentScores[s.studentId] = {
                name: s.studentName,
                class: s.studentClass,
                total: 0,
                count: 0
            };
        }
        studentScores[s.studentId].total += parseFloat(s.finalScore);
        studentScores[s.studentId].count++;
    });
    
    const rankings = Object.values(studentScores).map(s => ({
        ...s,
        avg: s.count ? (s.total / s.count).toFixed(1) : 0
    }));
    
    rankings.forEach(s => {
        const currentAvg = parseFloat(s.avg);
        const higherCount = rankings.filter(r => parseFloat(r.avg) > currentAvg).length;
        s.schoolRank = higherCount + 1;
    });
    
    rankings.sort((a, b) => a.schoolRank - b.schoolRank);
    
    const classes = {};
    rankings.forEach(s => {
        if (!classes[s.class]) classes[s.class] = [];
        classes[s.class].push(s);
    });
    
    Object.values(classes).forEach(classStudents => {
        classStudents.forEach(s => {
            const currentAvg = parseFloat(s.avg);
            const higherCount = classStudents.filter(r => parseFloat(r.avg) > currentAvg).length;
            s.classRank = higherCount + 1;
        });
    });
    
    if (studentId) {
        return rankings.find(s => s.name === appData.users.find(u => u.id === studentId)?.name);
    }
    return rankings;
}

function renderRankings() {
    const rankings = calculateRankings();
    return `
        <div class="content-card">
            <h2>全校排名</h2>
            <table>
                <thead>
                    <tr>
                        <th>排名</th><th>姓名</th><th>班级</th><th>平均分</th>
                    </tr>
                </thead>
                <tbody>
                    ${rankings.map(r => `
                        <tr>
                            <td style="font-weight:bold;color:${r.schoolRank <= 3 ? '#ffa502' : '#333'}">
                                ${r.schoolRank <= 3 ? ['🥇','🥈','🥉'][r.schoolRank-1] : r.schoolRank}
                            </td>
                            <td>${r.name}</td>
                            <td>${r.class}</td>
                            <td>${r.avg}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderStudentRank() {
    const rank = calculateRankings(currentUser.id);
    if (!rank) {
        return '<div class="content-card"><h2>我的排名</h2><p>暂无成绩数据</p></div>';
    }
    return `
        <div class="content-card">
            <h2>我的排名</h2>
            <div class="stats-grid">
                <div class="stat-card"><div class="number">${rank.schoolRank}</div><div class="label">全校排名</div></div>
                <div class="stat-card"><div class="number">${rank.classRank}</div><div class="label">班级排名</div></div>
                <div class="stat-card"><div class="number">${rank.avg}</div><div class="label">平均分</div></div>
                <div class="stat-card"><div class="number">${rank.count}</div><div class="label">课程数</div></div>
            </div>
        </div>
    `;
}

function renderMakeup() {
    const failScores = appData.scores.filter(s => parseFloat(s.finalScore) < 60);
    return `
        <div class="content-card">
            <h2>补考管理</h2>
            <table>
                <thead>
                    <tr>
                        <th>学生姓名</th><th>班级</th><th>课程名称</th><th>原成绩</th><th>补考成绩</th><th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${failScores.map(s => {
                        const course = appData.courses.find(c => c.id === s.courseId);
                        return `<tr>
                            <td>${s.studentName}</td>
                            <td>${s.studentClass}</td>
                            <td>${course?.name || '未知'}</td>
                            <td style="color:red;font-weight:bold">${s.finalScore}</td>
                            <td><input type="number" class="score-input makeup-${s.studentId}-${s.courseId}" min="0" max="100" value="${s.makeupScore || ''}"></td>
                            <td><button class="btn btn-warning btn-sm" onclick="saveMakeup('${s.studentId}', '${s.courseId}', '${course?.weight}')">保存</button></td>
                        </tr>`;
                    }).join('')}
                    ${failScores.length === 0 ? '<tr><td colspan="6" style="text-align:center">暂无不及格学生</td></tr>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

function saveMakeup(studentId, courseId, weight) {
    const makeupScore = document.querySelector(`.makeup-${studentId}-${courseId}`).value;
    api('/api/makeup/save', { studentId, courseId, makeupScore, weight }).then(() => showPage('makeup'));
}

document.getElementById('password').addEventListener('keypress', e => {
    if (e.key === 'Enter') login();
});
