#include <GL/glut.h>
#include <cstdlib>

float rotX = 15.0f;
float rotY = -25.0f;

// ------------------------------------
// Draw text
// ------------------------------------
void drawText()
{
    glColor3f(1.0f, 1.0f, 1.0f);

    glPushMatrix();

    glTranslatef(-0.48f, 0.10f, 0.21f);
    glScalef(0.0015f, 0.0015f, 0.0015f);

    const char* text = "OUR LIBRARY";

    for (int i = 0; text[i] != '\0'; i++)
    {
        glutStrokeCharacter(GLUT_STROKE_ROMAN, text[i]);
    }

    glPopMatrix();
}

// ------------------------------------
// Draw 3D Book
// ------------------------------------
void drawBook()
{
    // Front cover
    glColor3f(0.08f, 0.25f, 0.65f);

    glBegin(GL_QUADS);

    glVertex3f(-0.7f, -0.9f,  0.2f);
    glVertex3f( 0.7f, -0.9f,  0.2f);
    glVertex3f( 0.7f,  0.9f,  0.2f);
    glVertex3f(-0.7f,  0.9f,  0.2f);

    glEnd();

    // Back cover
    glColor3f(0.05f, 0.15f, 0.40f);

    glBegin(GL_QUADS);

    glVertex3f(-0.7f, -0.9f, -0.2f);
    glVertex3f(-0.7f,  0.9f, -0.2f);
    glVertex3f( 0.7f,  0.9f, -0.2f);
    glVertex3f( 0.7f, -0.9f, -0.2f);

    glEnd();

    // Left side
    glColor3f(0.06f, 0.18f, 0.45f);

    glBegin(GL_QUADS);

    glVertex3f(-0.7f, -0.9f, -0.2f);
    glVertex3f(-0.7f, -0.9f,  0.2f);
    glVertex3f(-0.7f,  0.9f,  0.2f);
    glVertex3f(-0.7f,  0.9f, -0.2f);

    glEnd();

    // Right side
    glBegin(GL_QUADS);

    glVertex3f(0.7f, -0.9f,  0.2f);
    glVertex3f(0.7f, -0.9f, -0.2f);
    glVertex3f(0.7f,  0.9f, -0.2f);
    glVertex3f(0.7f,  0.9f,  0.2f);

    glEnd();

    // Top pages
    glColor3f(0.9f, 0.88f, 0.78f);

    glBegin(GL_QUADS);

    glVertex3f(-0.7f, 0.9f,  0.2f);
    glVertex3f( 0.7f, 0.9f,  0.2f);
    glVertex3f( 0.7f, 0.9f, -0.2f);
    glVertex3f(-0.7f, 0.9f, -0.2f);

    glEnd();

    // Bottom
    glBegin(GL_QUADS);

    glVertex3f(-0.7f, -0.9f, -0.2f);
    glVertex3f( 0.7f, -0.9f, -0.2f);
    glVertex3f( 0.7f, -0.9f,  0.2f);
    glVertex3f(-0.7f, -0.9f,  0.2f);

    glEnd();

    // Text
    drawText();
}

// ------------------------------------
// Display
// ------------------------------------
void display()
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glLoadIdentity();

    glTranslatef(0.0f, 0.0f, -3.5f);

    glRotatef(rotX, 1.0f, 0.0f, 0.0f);
    glRotatef(rotY, 0.0f, 1.0f, 0.0f);

    drawBook();

    glutSwapBuffers();
}

// ------------------------------------
// Keyboard
// ------------------------------------
void keyboard(unsigned char key, int x, int y)
{
    if (key == 'r' || key == 'R')
    {
        rotX = 15.0f;
        rotY = -25.0f;
    }

    if (key == 27)
    {
        exit(0);
    }

    glutPostRedisplay();
}

// ------------------------------------
// Special keys
// ------------------------------------
void specialKeys(int key, int x, int y)
{
    if (key == GLUT_KEY_LEFT)
        rotY -= 10.0f;

    if (key == GLUT_KEY_RIGHT)
        rotY += 10.0f;

    if (key == GLUT_KEY_UP)
        rotX -= 10.0f;

    if (key == GLUT_KEY_DOWN)
        rotX += 10.0f;

    glutPostRedisplay();
}

// ------------------------------------
// Initialization
// ------------------------------------
void init()
{
    glEnable(GL_DEPTH_TEST);

    glClearColor(
        0.95f,
        0.95f,
        0.95f,
        1.0f
    );

    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();

    gluPerspective(
        45.0,
        800.0 / 600.0,
        1.0,
        100.0
    );

    glMatrixMode(GL_MODELVIEW);
}

// ------------------------------------
// Main
// ------------------------------------
int main(int argc, char** argv)
{
    glutInit(&argc, argv);

    glutInitDisplayMode(
        GLUT_DOUBLE |
        GLUT_RGB |
        GLUT_DEPTH
    );

    glutInitWindowSize(800, 600);

    glutCreateWindow(
        "SMARTLIB - OUR LIBRARY"
    );

    init();

    glutDisplayFunc(display);
    glutKeyboardFunc(keyboard);
    glutSpecialFunc(specialKeys);

    glutMainLoop();

    return 0;
}