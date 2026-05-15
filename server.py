#!/usr/bin/env python3
import json
import os
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
import hashlib

DATA_FILE = 'data.json'

def load_data():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {
        'users': [
            {'id': 'admin', 'password': hashlib.md5('admin123'.encode()).hexdigest(), 'role': 'admin', 'name': '系统管理员'},
            {'id': 'teacher1', 'password': hashlib.md5('teacher123'.encode()).hexdigest(), 'role': 'teacher', 'name': '张老师'},
            {'id': 'teacher2', 'password': hashlib.md5('teacher123'.encode()).hexdigest(), 'role': 'teacher', 'name': '李老师'},
            {'id': 'student1', 'password': hashlib.md5('student123'.encode()).hexdigest(), 'role': 'student', 'name': '学生甲', 'class': '计算机1班'},
            {'id': 'student2', 'password': hashlib.md5('student123'.encode()).hexdigest(), 'role': 'student', 'name': '学生乙', 'class': '计算机1班'},
            {'id': 'student3', 'password': hashlib.md5('student123'.encode()).hexdigest(), 'role': 'student', 'name': '学生丙', 'class': '计算机2班'},
        ],
        'courses': [],
        'enrollments': [],
        'scores': []
    }

def save_data(data):
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

class Handler(BaseHTTPRequestHandler):
    def _set_headers(self, content_type='application/json'):
        self.send_response(200)
        self.send_header('Content-type', content_type)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        params = parse_qs(parsed.query)

        if path == '/':
            self._set_headers('text/html')
            with open('index.html', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
        elif path.endswith('.html') or path.endswith('.css') or path.endswith('.js'):
            file_path = path.lstrip('/')
            if os.path.exists(file_path):
                self._set_headers('text/html' if path.endswith('.html') else 'text/css' if path.endswith('.css') else 'application/javascript')
                with open(file_path, 'r', encoding='utf-8') as f:
                    self.wfile.write(f.read().encode())
            else:
                self.send_response(404)
                self.end_headers()
        elif path == '/api/data':
            self._set_headers()
            data = load_data()
            self.wfile.write(json.dumps(data, ensure_ascii=False).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        content_length = int(self.headers['Content-Length'])
        post_data = self.rfile.read(content_length)
        data = json.loads(post_data.decode())

        if path == '/api/login':
            self._set_headers()
            db = load_data()
            user = next((u for u in db['users'] if u['id'] == data['username']), None)
            if user and user['password'] == hashlib.md5(data['password'].encode()).hexdigest():
                self.wfile.write(json.dumps({'success': True, 'user': {k: v for k, v in user.items() if k != 'password'}}).encode())
            else:
                self.wfile.write(json.dumps({'success': False, 'message': '用户名或密码错误'}).encode())
        elif path == '/api/course/create':
            self._set_headers()
            db = load_data()
            course = {
                'id': str(len(db['courses']) + 1),
                'name': data['name'],
                'teacherId': data['teacherId'],
                'teacherName': data['teacherName'],
                'quota': int(data['quota']),
                'weight': data['weight'],
                'status': 'pending'
            }
            db['courses'].append(course)
            save_data(db)
            self.wfile.write(json.dumps({'success': True, 'course': course}).encode())
        elif path == '/api/course/approve':
            self._set_headers()
            db = load_data()
            for course in db['courses']:
                if course['id'] == data['courseId']:
                    course['status'] = 'approved'
                    break
            save_data(db)
            self.wfile.write(json.dumps({'success': True}).encode())
        elif path == '/api/course/enroll':
            self._set_headers()
            db = load_data()
            course = next((c for c in db['courses'] if c['id'] == data['courseId']), None)
            if not course:
                self.wfile.write(json.dumps({'success': False, 'message': '课程不存在'}).encode())
                return
            
            already_enrolled = any(e for e in db['enrollments'] if e['courseId'] == data['courseId'] and e['studentId'] == data['studentId'])
            if already_enrolled:
                self.wfile.write(json.dumps({'success': False, 'message': '已选过该课程'}).encode())
                return
            
            enrolled = len([e for e in db['enrollments'] if e['courseId'] == data['courseId']])
            if enrolled < course['quota']:
                enrollment = {
                    'id': str(len(db['enrollments']) + 1),
                    'studentId': data['studentId'],
                    'studentName': data['studentName'],
                    'studentClass': data['studentClass'],
                    'courseId': data['courseId'],
                    'courseName': course['name'],
                    'teacherName': course['teacherName']
                }
                db['enrollments'].append(enrollment)
                save_data(db)
                self.wfile.write(json.dumps({'success': True}).encode())
            else:
                self.wfile.write(json.dumps({'success': False, 'message': '选课失败，名额已满'}).encode())
        elif path == '/api/score/save':
            self._set_headers()
            db = load_data()
            for score_data in data['scores']:
                existing = next((s for s in db['scores'] if s['studentId'] == score_data['studentId'] and s['courseId'] == score_data['courseId']), None)
                if existing:
                    existing.update(score_data)
                else:
                    score_data['id'] = str(len(db['scores']) + 1)
                    db['scores'].append(score_data)
            save_data(db)
            self.wfile.write(json.dumps({'success': True}).encode())
        elif path == '/api/makeup/save':
            self._set_headers()
            db = load_data()
            for score in db['scores']:
                if score['studentId'] == data['studentId'] and score['courseId'] == data['courseId']:
                    score['makeupScore'] = data['makeupScore']
                    original_final = float(score['finalScore'])
                    makeup_score = float(data['makeupScore'])
                    score['finalScore'] = str(round(max(original_final, makeup_score), 1))
                    break
            save_data(db)
            self.wfile.write(json.dumps({'success': True}).encode())
        else:
            self.send_response(404)
            self.end_headers()

def run(server_class=HTTPServer, handler_class=Handler, port=8080):
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f'Starting server on port {port}...')
    print(f'Visit http://localhost:{port}')
    httpd.serve_forever()

if __name__ == '__main__':
    run()
