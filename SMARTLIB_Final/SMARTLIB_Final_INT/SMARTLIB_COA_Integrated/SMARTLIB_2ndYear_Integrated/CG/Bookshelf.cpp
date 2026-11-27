
#include <GL/glut.h>
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
using namespace std;

struct Book {
    string title;
    float height;
    float r, g, b;
};

vector<Book> books = {
    {"CPP", 145, 0.05, 0.25, 0.75},
    {"DSA", 170, 0.75, 0.02, 0.08},
    {"GRAPHICS", 155, 0.05, 0.35, 0.85},
    {"PYTHON", 135, 0.85, 0.05, 0.10},
    {"JAVA", 165, 0.05, 0.20, 0.65},
    {"AIML", 150, 0.75, 0.02, 0.08},
    {"DATABASE", 175, 0.08, 0.30, 0.75},
    {"OS", 140, 0.85, 0.05, 0.12}
};

int selected = 0;
float zoom = 1.0;
float lift = 0;

void rectangle(float x1, float y1, float x2, float y2,
               float r, float g, float b) {
    glColor3f(r, g, b);
    glBegin(GL_QUADS);
    glVertex2f(x1, y1);
    glVertex2f(x2, y1);
    glVertex2f(x2, y2);
    glVertex2f(x1, y2);
    glEnd();
}

void drawText(float x, float y, string text) {
    glRasterPos2f(x, y);
    for (char c : text)
        glutBitmapCharacter(GLUT_BITMAP_HELVETICA_12, c);
}

void verticalText(float x, float y, string title) {
    glPushMatrix();
    glTranslatef(x, y, 0);
    glRotatef(90, 0, 0, 1);
    glColor3f(1, 1, 1);

    for (char c : title)
        glutBitmapCharacter(GLUT_BITMAP_HELVETICA_10, c);

    glPopMatrix();
}

void drawBook(int i, float x) {
    Book b = books[i];
    float bottom = 125;

    if (i == selected)
        bottom += lift;

    glPushMatrix();

    if (i == selected) {
        glTranslatef(x + 18, bottom + b.height / 2, 0);
        glScalef(zoom, zoom, 1);
        glTranslatef(-(x + 18), -(bottom + b.height / 2), 0);
    }

    rectangle(x + 5, bottom - 4, x + 43, bottom + b.height + 3,
              0.65, 0.65, 0.65);

    rectangle(x, bottom, x + 36, bottom + b.height,
              b.r, b.g, b.b);

    rectangle(x + 3, bottom, x + 6, bottom + b.height,
              0.45, 0.65, 1.0);

    rectangle(x + 36, bottom + 3, x + 42, bottom + b.height - 3,
              0.90, 0.86, 0.76);

    verticalText(x + 22, bottom + 12, b.title);

    if (i == selected) {
        glColor3f(1, 0.85, 0);
        glLineWidth(3);

        glBegin(GL_LINE_LOOP);
        glVertex2f(x - 2, bottom - 2);
        glVertex2f(x + 44, bottom - 2);
        glVertex2f(x + 44, bottom + b.height + 2);
        glVertex2f(x - 2, bottom + b.height + 2);
        glEnd();

        glLineWidth(1);
    }

    glPopMatrix();
}

void display() {
    glClear(GL_COLOR_BUFFER_BIT);

    rectangle(0, 0, 800, 500, 0.88, 0.95, 0.91);

    glColor3f(0.08, 0.25, 0.15);
    drawText(30, 455, "SMARTLIB - COMPUTER GRAPHICS BOOKSHELF");

    drawText(30, 430, "3D Style Library Book Display");

    for (int i = 0; i < books.size(); i++)
        drawBook(i, 100 + i * 65);

    rectangle(65, 112, 735, 125, 0.55, 0.32, 0.15);
    rectangle(65, 122, 735, 125, 0.85, 0.62, 0.36);

    rectangle(100, 70, 125, 112, 0.55, 0.32, 0.15);
    rectangle(675, 70, 700, 112, 0.55, 0.32, 0.15);

    drawText(30, 45, "Selected Book: " + books[selected].title);
    drawText(30, 25, "A/D or Arrows: Move | W/S: Lift | +/-: Zoom | ESC: Exit");

    glutSwapBuffers();
}

void keyboard(unsigned char key, int x, int y) {
    switch (key) {
        case 'a':
        case 'A':
            selected = (selected - 1 + books.size()) % books.size();
            break;

        case 'd':
        case 'D':
            selected = (selected + 1) % books.size();
            break;

        case 'w':
        case 'W':
            lift = min(lift + 5.0f, 30.0f);
            break;

        case 's':
        case 'S':
            lift = max(lift - 5.0f, 0.0f);
            break;

        case '+':
        case '=':
            zoom = min(zoom + 0.1f, 1.5f);
            break;

        case '-':
            zoom = max(zoom - 0.1f, 0.6f);
            break;

        case 13:
            cout << "Selected Book: " << books[selected].title << endl;
            break;

        case 27:
            exit(0);
    }

    glutPostRedisplay();
}

void specialKeys(int key, int x, int y) {
    if (key == GLUT_KEY_LEFT)
        selected = (selected - 1 + books.size()) % books.size();

    if (key == GLUT_KEY_RIGHT)
        selected = (selected + 1) % books.size();

    if (key == GLUT_KEY_UP)
        lift = min(lift + 5.0f, 30.0f);

    if (key == GLUT_KEY_DOWN)
        lift = max(lift - 5.0f, 0.0f);

    glutPostRedisplay();
}

void reshape(int w, int h) {
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(0, 800, 0, 500);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
}

int main(int argc, char** argv) {
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);
    glutInitWindowSize(900, 550);
    glutCreateWindow("SMARTLIB Bookshelf");

    glutDisplayFunc(display);
    glutReshapeFunc(reshape);
    glutKeyboardFunc(keyboard);
    glutSpecialFunc(specialKeys);

    glClearColor(0.88, 0.95, 0.91, 1);

    glutMainLoop();
    return 0;
}
