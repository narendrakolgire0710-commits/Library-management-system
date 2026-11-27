#include <GL/glut.h>
#include <cstdlib>

// =====================================================
// SMARTLIB - COMPUTER GRAPHICS
// Individual Book Movement
//
// Algorithms used:
// 1. DDA Line Drawing Algorithm
// 2. Bresenham Line Drawing Algorithm
// 3. Translation
// 4. Scaling
// =====================================================

float scale = 1.0f;

int selectedBook = 0;

bool showDDA = false;
bool showBresenham = false;

// Five books
float bookX[5] =
{
    -0.70f,
    -0.45f,
    -0.20f,
     0.10f,
     0.35f
};

float bookY[5] =
{
    -0.50f,
    -0.50f,
    -0.50f,
    -0.50f,
    -0.50f
};


// =====================================================
// DDA LINE DRAWING ALGORITHM
// =====================================================

void DDA(int x1, int y1, int x2, int y2)
{
    int dx = x2 - x1;
    int dy = y2 - y1;

    int steps = abs(dx) > abs(dy) ? abs(dx) : abs(dy);

    float xInc = (float)dx / steps;
    float yInc = (float)dy / steps;

    float x = x1;
    float y = y1;

    for (int i = 0; i <= steps; i++)
    {
        glVertex2f(
            x / 400.0f,
            y / 300.0f
        );

        x += xInc;
        y += yInc;
    }
}


// =====================================================
// BRESENHAM LINE DRAWING ALGORITHM
// =====================================================

void Bresenham(int x1, int y1, int x2, int y2)
{
    int dx = abs(x2 - x1);
    int dy = abs(y2 - y1);

    int sx = (x1 < x2) ? 1 : -1;
    int sy = (y1 < y2) ? 1 : -1;

    int error = dx - dy;

    while (true)
    {
        glVertex2f(
            x1 / 400.0f,
            y1 / 300.0f
        );

        if (x1 == x2 && y1 == y2)
            break;

        int e2 = 2 * error;

        if (e2 > -dy)
        {
            error -= dy;
            x1 += sx;
        }

        if (e2 < dx)
        {
            error += dx;
            y1 += sy;
        }
    }
}


// =====================================================
// DRAW BOOK
// =====================================================

void drawBook(
    float x,
    float y,
    float width,
    float height,
    bool selected
)
{
    glColor3f(
        0.20f,
        0.45f,
        0.80f
    );

    glBegin(GL_QUADS);

    glVertex2f(x, y);

    glVertex2f(
        x + width,
        y
    );

    glVertex2f(
        x + width,
        y + height
    );

    glVertex2f(
        x,
        y + height
    );

    glEnd();


    // Highlight selected book
    if (selected)
    {
        glColor3f(
            1.0f,
            1.0f,
            0.0f
        );

        glLineWidth(3.0f);

        glBegin(GL_LINE_LOOP);

        glVertex2f(
            x - 0.01f,
            y - 0.01f
        );

        glVertex2f(
            x + width + 0.01f,
            y - 0.01f
        );

        glVertex2f(
            x + width + 0.01f,
            y + height + 0.01f
        );

        glVertex2f(
            x - 0.01f,
            y + height + 0.01f
        );

        glEnd();
    }
}


// =====================================================
// DISPLAY
// =====================================================

void display()
{
    glClear(GL_COLOR_BUFFER_BIT);

    glPushMatrix();

    // Scaling Algorithm / Transformation
    glScalef(
        scale,
        scale,
        1.0f
    );


    // =================================================
    // SHELVES
    // =================================================

    glColor3f(
        0.45f,
        0.25f,
        0.10f
    );

    glBegin(GL_QUADS);

    // Bottom shelf
    glVertex2f(-0.85f, -0.60f);
    glVertex2f( 0.85f, -0.60f);
    glVertex2f( 0.85f, -0.50f);
    glVertex2f(-0.85f, -0.50f);

    // Top shelf
    glVertex2f(-0.85f, 0.0f);
    glVertex2f( 0.85f, 0.0f);
    glVertex2f( 0.85f, 0.10f);
    glVertex2f(-0.85f, 0.10f);

    glEnd();


    // =================================================
    // BOOKS
    // =================================================

    for (int i = 0; i < 5; i++)
    {
        drawBook(
            bookX[i],
            bookY[i],
            0.14f,
            0.45f,
            i == selectedBook
        );
    }


    // =================================================
    // DDA ALGORITHM
    // Press L to show
    // =================================================

    if (showDDA)
    {
        glColor3f(
            1.0f,
            1.0f,
            1.0f
        );

        glBegin(GL_POINTS);

        DDA(
            -300,
            220,
            -100,
            150
        );

        glEnd();
    }


    // =================================================
    // BRESENHAM ALGORITHM
    // Press B to show
    // =================================================

    if (showBresenham)
    {
        glColor3f(
            1.0f,
            0.0f,
            0.0f
        );

        glBegin(GL_POINTS);

        Bresenham(
            100,
            220,
            300,
            150
        );

        glEnd();
    }


    glPopMatrix();

    glutSwapBuffers();
}


// =====================================================
// KEYBOARD CONTROLS
// =====================================================

void keyboard(
    unsigned char key,
    int,
    int
)
{
    // Select books
    if (key >= '1' && key <= '5')
    {
        selectedBook =
            key - '1';
    }


    // Translation - move left
    if (key == 'a' || key == 'A')
    {
        bookX[selectedBook] -= 0.05f;
    }


    // Translation - move right
    if (key == 'd' || key == 'D')
    {
        bookX[selectedBook] += 0.05f;
    }


    // Translation - move up
    if (key == 'w' || key == 'W')
    {
        bookY[selectedBook] = 0.10f;
    }


    // Translation - move down
    if (key == 's' || key == 'S')
    {
        bookY[selectedBook] = -0.50f;
    }


    // Scaling - zoom in
    if (key == '+')
    {
        scale += 0.05f;
    }


    // Scaling - zoom out
    if (key == '-' && scale > 0.20f)
    {
        scale -= 0.05f;
    }


    // DDA Algorithm
    if (key == 'l' || key == 'L')
    {
        showDDA = !showDDA;
    }


    // Bresenham Algorithm
    if (key == 'b' || key == 'B')
    {
        showBresenham = !showBresenham;
    }


    // ESC
    if (key == 27)
    {
        exit(0);
    }

    glutPostRedisplay();
}


// =====================================================
// MAIN
// =====================================================

int main(
    int argc,
    char** argv
)
{
    glutInit(
        &argc,
        argv
    );

    glutInitDisplayMode(
        GLUT_DOUBLE |
        GLUT_RGB
    );

    glutInitWindowSize(
        800,
        600
    );

    glutCreateWindow(
        "SMARTLIB - Computer Graphics"
    );

    glClearColor(
        0.07f,
        0.10f,
        0.16f,
        1.0f
    );

    glutDisplayFunc(
        display
    );

    glutKeyboardFunc(
        keyboard
    );

    glutMainLoop();

    return 0;
}