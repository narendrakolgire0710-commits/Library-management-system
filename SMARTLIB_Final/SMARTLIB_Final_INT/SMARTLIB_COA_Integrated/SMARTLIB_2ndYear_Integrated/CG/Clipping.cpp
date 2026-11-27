#include <GL/glut.h>

void display()
{
    glClear(GL_COLOR_BUFFER_BIT);

    // Clipping area
    glEnable(GL_SCISSOR_TEST);
    glScissor(150, 100, 500, 300);

    // Background
    glColor3f(0.9, 0.9, 0.9);
    glBegin(GL_QUADS);
        glVertex2f(-1, -1);
        glVertex2f(1, -1);
        glVertex2f(1, 1);
        glVertex2f(-1, 1);
    glEnd();

    // Shelf 1
    glColor3f(0.5, 0.25, 0.05);
    glBegin(GL_QUADS);
        glVertex2f(-0.9, 0.4);
        glVertex2f(0.9, 0.4);
        glVertex2f(0.9, 0.3);
        glVertex2f(-0.9, 0.3);
    glEnd();

    // Books
    glColor3f(1, 0, 0);
    glBegin(GL_QUADS);
        glVertex2f(-0.7, 0.3);
        glVertex2f(-0.55, 0.3);
        glVertex2f(-0.55, -0.1);
        glVertex2f(-0.7, -0.1);
    glEnd();

    glColor3f(0, 0, 1);
    glBegin(GL_QUADS);
        glVertex2f(-0.5, 0.3);
        glVertex2f(-0.35, 0.3);
        glVertex2f(-0.35, -0.1);
        glVertex2f(-0.5, -0.1);
    glEnd();

    glColor3f(0, 0.7, 0);
    glBegin(GL_QUADS);
        glVertex2f(-0.3, 0.3);
        glVertex2f(-0.15, 0.3);
        glVertex2f(-0.15, -0.1);
        glVertex2f(-0.3, -0.1);
    glEnd();

    // Shelf 2
    glColor3f(0.5, 0.25, 0.05);
    glBegin(GL_QUADS);
        glVertex2f(-0.9, -0.15);
        glVertex2f(0.9, -0.15);
        glVertex2f(0.9, -0.25);
        glVertex2f(-0.9, -0.25);
    glEnd();

    glDisable(GL_SCISSOR_TEST);

    // Clipping boundary
    glColor3f(0, 0, 0);
    glBegin(GL_LINE_LOOP);
        glVertex2f(-0.75, 0.6);
        glVertex2f(0.75, 0.6);
        glVertex2f(0.75, -0.6);
        glVertex2f(-0.75, -0.6);
    glEnd();

    glFlush();
}

void init()
{
    glClearColor(1, 1, 1, 1);

    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();

    gluOrtho2D(-1, 1, -1, 1);

    glMatrixMode(GL_MODELVIEW);
}

int main(int argc, char** argv)
{
    glutInit(&argc, argv);

    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 500);
    glutCreateWindow("SmartLib - Book Shelf Clipping");

    init();

    glutDisplayFunc(display);

    glutMainLoop();

    return 0;
}